// checks the size and shape of design files before use
class PersistenceError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'PersistenceError';
    this.code = code;
    this.details = Object.freeze({ ...details });
  }
}

function requireThat(condition, code, message, details) {
  if (!condition) throw new PersistenceError(code, message, details);
}

const DEFAULT_LIMITS = Object.freeze({
  maxBytes: 2 * 1024 * 1024,
  maxDepth: 48,
  maxNodes: 100000,
  maxArrayLength: 10000,
  maxObjectKeys: 2048,
  maxStringLength: 65536,
  maxKeyLength: 256
});
const blocked = new Set(['__proto__', 'prototype', 'constructor']);
const utf8Length = text => new TextEncoder().encode(text).byteLength;
// limit large files before they can slow down the page
function limits(overrides = {}) {
  const result = { ...DEFAULT_LIMITS, ...overrides };
  requireThat(Object.keys(result).every(key => Object.hasOwn(DEFAULT_LIMITS, key)) &&
    Object.values(result).every(n => Number.isSafeInteger(n) && n > 0) && result.maxDepth <= 128,
    'INVALID_LIMITS', 'Invalid JSON resource limits.');
  return result;
}

function keyAllowed(key, policy) {
  requireThat(!blocked.has(key), 'UNSAFE_KEY', 'Unsafe JSON object key.');
  requireThat(key.length <= policy.maxKeyLength, 'KEY_TOO_LONG', 'JSON key is too long.');
}

function validNumber(n) {
  requireThat(Number.isFinite(n), 'INVALID_NUMBER', 'JSON numbers must be finite.');
  requireThat(!Number.isInteger(n) || Number.isSafeInteger(n), 'UNSAFE_NUMBER', 'JSON integer is outside the exact range.');
}

// reject getters and extra properties rather than reading them during a save
function checkObject(value) {
  const array = Array.isArray(value), proto = Object.getPrototypeOf(value);
  const constructor = proto && Object.getOwnPropertyDescriptor(proto, 'constructor');
  const plainPrototype = proto === null || (Object.getPrototypeOf(proto) === null &&
    constructor && 'value' in constructor && typeof constructor.value === 'function' &&
    constructor.value.prototype === proto &&
    Function.prototype.toString.call(constructor.value) === Function.prototype.toString.call(Object));
  requireThat(array || plainPrototype, 'NON_JSON_OBJECT', 'Only plain objects can be saved.');
  const keys = Reflect.ownKeys(value);
  requireThat(keys.every(key => typeof key === 'string'), 'NON_JSON_VALUE', 'Symbol properties cannot be saved.');
  return { keys, array };
}

function writeArray(value, depth, keys, policy, emit, visit) {
  requireThat(value.length <= policy.maxArrayLength, 'ARRAY_TOO_LONG', 'Array is too long.');
  requireThat(keys.length === value.length + 1 && keys.includes('length'), 'NON_JSON_ARRAY', 'Sparse or extended arrays cannot be saved.');
  emit('[');
  for (let i = 0; i < value.length; i++) {
    const d = Object.getOwnPropertyDescriptor(value, String(i));
    requireThat(d && 'value' in d && d.enumerable, 'NON_JSON_ARRAY', 'Array values must be ordinary data properties.');
    if (i) emit(',');
    visit(d.value, depth + 1);
  }
  emit(']');
}

// sorting keys keeps two exports of the same design identical
function writeObject(value, depth, keys, policy, emit, visit) {
  requireThat(keys.length <= policy.maxObjectKeys, 'TOO_MANY_KEYS', 'Object has too many fields.');
  emit('{');
  keys.sort().forEach((key, i) => {
    keyAllowed(key, policy);
    const d = Object.getOwnPropertyDescriptor(value, key);
    requireThat('value' in d && d.enumerable, 'NON_JSON_PROPERTY', 'Getters or hidden properties cannot be saved.');
    if (i) emit(',');
    emit(JSON.stringify(key));
    emit(':');
    visit(d.value, depth + 1);
  });
  emit('}');
}

function stringify(input, overrides) {
  const policy = limits(overrides);
  const seen = new Set();
  const chunks = [];
  let nodes = 0, length = 0;

  function emit(s) {
    length += s.length;
    requireThat(length <= policy.maxBytes, 'TOO_LARGE', 'Design exceeds the JSON byte limit.');
    chunks.push(s);
  }
  // check nested values as well as the outer design
  function visit(value, depth) {
    requireThat(depth <= policy.maxDepth, 'TOO_DEEP', 'Design is nested too deeply.');
    requireThat(++nodes <= policy.maxNodes, 'TOO_COMPLEX', 'Design contains too many values.');
    if (value === null) { emit('null'); return; }
    if (typeof value === 'boolean') { emit(String(value)); return; }
    if (typeof value === 'number') {
      validNumber(value);
      emit(Object.is(value, -0) ? '-0' : String(value)); return;
    }
    if (typeof value === 'string') {
      requireThat(value.length <= policy.maxStringLength, 'STRING_TOO_LONG', 'Design string is too long.');
      emit(JSON.stringify(value));
      return;
    }
    requireThat(typeof value === 'object', 'NON_JSON_VALUE', 'Only plain JSON data can be saved.');
    requireThat(!seen.has(value), 'CYCLIC_VALUE', 'Cyclic data cannot be saved.');
    const { keys, array } = checkObject(value);
    seen.add(value);
    const write = array ? writeArray : writeObject;
    write(value, depth, keys, policy, emit, visit);
    seen.delete(value);
  }
  visit(input, 0);
  const result = chunks.join('');
  requireThat(utf8Length(result) <= policy.maxBytes, 'TOO_LARGE', 'Design exceeds the JSON byte limit.');
  return result;
}

function bad(reader) {
  throw new PersistenceError('INVALID_JSON', 'Malformed JSON.', { offset: reader.at });
}

function space(reader) {
  const { text } = reader;
  while (reader.at < text.length && /[\t\r\n ]/.test(text[reader.at])) reader.at++;
}

function readString(reader, isKey = false) {
  const { text, policy } = reader;
  if (text[reader.at] !== '"') bad(reader);
  const start = reader.at++;
  let closed = false;
  while (reader.at < text.length) {
    const c = text.charCodeAt(reader.at++);
    if (c === 34) { closed = true; break; }
    if (c < 32) bad(reader);
    if (c === 92) {
      const escape = text[reader.at++];
      if (escape === 'u') {
        if (!/^[0-9a-fA-F]{4}$/.test(text.slice(reader.at, reader.at + 4))) bad(reader);
        reader.at += 4;
      } else if (!'"\\/bfnrt'.includes(escape ?? '\u0000')) bad(reader);
    }
    requireThat(reader.at - start <= policy.maxStringLength * 6 + 2, 'STRING_TOO_LONG', 'Design string is too long.');
  }
  if (!closed) bad(reader);
  let s;
  try { s = JSON.parse(text.slice(start, reader.at)); } catch { bad(reader); }
  requireThat(s.length <= (isKey ? policy.maxKeyLength : policy.maxStringLength), 'STRING_TOO_LONG', 'Design string is too long.');
  if (isKey) keyAllowed(s, policy);
  return s;
}

function readObject(reader, depth) {
  const { text, policy } = reader;
  reader.at++;
  space(reader);
  const out = {}, seen = new Set();
  if (text[reader.at] === '}') { reader.at++; return out; }
  while (reader.at < text.length) {
    space(reader);
    const key = readString(reader, true);
    requireThat(!seen.has(key), 'DUPLICATE_KEY', 'Duplicate JSON object key rejected.');
    seen.add(key);
    requireThat(seen.size <= policy.maxObjectKeys, 'TOO_MANY_KEYS', 'Object has too many fields.');
    space(reader);
    if (text[reader.at++] !== ':') bad(reader);
    Object.defineProperty(out, key, { value: readValue(reader, depth + 1), enumerable: true, configurable: true, writable: true });
    space(reader);
    if (text[reader.at] === '}') { reader.at++; return out; }
    if (text[reader.at++] !== ',') bad(reader);
  }
  bad(reader);
}

function readArray(reader, depth) {
  const { text, policy } = reader;
  reader.at++;
  space(reader);
  const out = [];
  if (text[reader.at] === ']') { reader.at++; return out; }
  while (reader.at < text.length) {
    requireThat(out.length < policy.maxArrayLength, 'ARRAY_TOO_LONG', 'Array is too long.');
    out.push(readValue(reader, depth + 1));
    space(reader);
    if (text[reader.at] === ']') { reader.at++; return out; }
    if (text[reader.at++] !== ',') bad(reader);
  }
  bad(reader);
}

// keep track of depth while reading nested lists and objects
function readValue(reader, depth) {
  const { text, policy, numberPattern } = reader;
  space(reader);
  requireThat(depth <= policy.maxDepth, 'TOO_DEEP', 'Design is nested too deeply.');
  requireThat(++reader.nodes <= policy.maxNodes, 'TOO_COMPLEX', 'Design contains too many values.');
  if (text[reader.at] === '"') return readString(reader);
  if (text[reader.at] === '{') return readObject(reader, depth);
  if (text[reader.at] === '[') return readArray(reader, depth);
  for (const [literal, result] of [['true', true], ['false', false], ['null', null]]) {
    if (text.startsWith(literal, reader.at)) { reader.at += literal.length; return result; }
  }
  numberPattern.lastIndex = reader.at;
  const match = numberPattern.exec(text);
  if (!match) bad(reader);
  reader.at += match[0].length;
  const n = Number(match[0]);
  validNumber(n);
  requireThat(n !== 0 || !/[1-9]/.test(match[0].split(/[eE]/)[0]), 'NUMBER_UNDERFLOW', 'Number is too small to represent.');
  return n;
}

// read each key before a repeated name can hide an earlier value
function parse(text, overrides) {
  const policy = limits(overrides);
  requireThat(typeof text === 'string', 'INVALID_JSON', 'Expected JSON text.');
  requireThat(text.length <= policy.maxBytes && utf8Length(text) <= policy.maxBytes, 'TOO_LARGE', 'Design exceeds the JSON byte limit.');
  const numberPattern = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
  const reader = { text, policy, numberPattern, at: 0, nodes: 0 };
  const result = readValue(reader, 0);
  space(reader);
  if (reader.at !== text.length) bad(reader);
  return result;
}

const clone = value => parse(stringify(value));
export const CCLDesignJSON = Object.freeze({ PersistenceError, requireThat, DEFAULT_LIMITS, parse, stringify, clone, utf8Length });
