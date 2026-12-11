/* Bounded JSON transport for CCL. No dependencies or Builder mutations.
 * Rejects duplicate keys and values JSON.stringify would silently discard.
 */
(function (global) {
  'use strict';
  class PersistenceError extends Error {
    constructor(code, message, details = {}) {
      super(message); this.name = 'PersistenceError'; this.code = code;
      this.details = Object.freeze({ ...details });
    }
  }
  function requireThat(condition, code, message, details) {
    if (!condition) throw new PersistenceError(code, message, details);
  }
  const DEFAULT_LIMITS = Object.freeze({ maxBytes: 2 * 1024 * 1024, maxDepth: 48,
    maxNodes: 100000, maxArrayLength: 10000, maxObjectKeys: 2048,
    maxStringLength: 65536, maxKeyLength: 256 });
  const blocked = new Set(['__proto__', 'prototype', 'constructor']);
  const utf8Length = text => new TextEncoder().encode(text).byteLength;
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
  function stringify(input, overrides) {
    const policy = limits(overrides); const seen = new Set(); const chunks = [];
    let nodes = 0, length = 0;
    function emit(s) {
      length += s.length;
      requireThat(length <= policy.maxBytes, 'TOO_LARGE', 'Design exceeds the JSON byte limit.');
      chunks.push(s);
    }
    function visit(value, depth) {
      requireThat(depth <= policy.maxDepth, 'TOO_DEEP', 'Design is nested too deeply.');
      requireThat(++nodes <= policy.maxNodes, 'TOO_COMPLEX', 'Design contains too many values.');
      if (value === null) { emit('null'); return; }
      if (typeof value === 'boolean') { emit(String(value)); return; }
      if (typeof value === 'number') { validNumber(value); emit(Object.is(value, -0) ? '-0' : String(value)); return; }
      if (typeof value === 'string') {
        requireThat(value.length <= policy.maxStringLength, 'STRING_TOO_LONG', 'Design string is too long.');
        emit(JSON.stringify(value)); return;
      }
      requireThat(typeof value === 'object', 'NON_JSON_VALUE', 'Only plain JSON data can be saved.');
      requireThat(!seen.has(value), 'CYCLIC_VALUE', 'Cyclic data cannot be saved.');
      const array = Array.isArray(value), proto = Object.getPrototypeOf(value);
      // Accept another realm's actual Object.prototype, not a custom null-root
      // prototype whose inherited data would silently disappear from the file.
      const constructor = proto && Object.getOwnPropertyDescriptor(proto, 'constructor');
      const plainPrototype = proto === null || (Object.getPrototypeOf(proto) === null &&
        constructor && 'value' in constructor && typeof constructor.value === 'function' &&
        constructor.value.prototype === proto &&
        Function.prototype.toString.call(constructor.value) === Function.prototype.toString.call(Object));
      requireThat(array || plainPrototype, 'NON_JSON_OBJECT', 'Only plain objects can be saved.');
      const keys = Reflect.ownKeys(value);
      requireThat(keys.every(key => typeof key === 'string'), 'NON_JSON_VALUE', 'Symbol properties cannot be saved.');
      seen.add(value);
      if (array) {
        requireThat(value.length <= policy.maxArrayLength, 'ARRAY_TOO_LONG', 'Array is too long.');
        requireThat(keys.length === value.length + 1 && keys.includes('length'), 'NON_JSON_ARRAY', 'Sparse or extended arrays cannot be saved.');
        emit('[');
        for (let i = 0; i < value.length; i++) {
          const d = Object.getOwnPropertyDescriptor(value, String(i));
          requireThat(d && 'value' in d && d.enumerable, 'NON_JSON_ARRAY', 'Array values must be ordinary data properties.');
          if (i) emit(','); visit(d.value, depth + 1);
        }
        emit(']');
      } else {
        requireThat(keys.length <= policy.maxObjectKeys, 'TOO_MANY_KEYS', 'Object has too many fields.');
        emit('{');
        keys.sort().forEach((key, i) => {
          keyAllowed(key, policy); const d = Object.getOwnPropertyDescriptor(value, key);
          requireThat('value' in d && d.enumerable, 'NON_JSON_PROPERTY', 'Getters or hidden properties cannot be saved.');
          if (i) emit(','); emit(JSON.stringify(key)); emit(':'); visit(d.value, depth + 1);
        });
        emit('}');
      }
      seen.delete(value);
    }
    visit(input, 0); const result = chunks.join('');
    requireThat(utf8Length(result) <= policy.maxBytes, 'TOO_LARGE', 'Design exceeds the JSON byte limit.');
    return result;
  }
  function parse(text, overrides) {
    const policy = limits(overrides);
    requireThat(typeof text === 'string', 'INVALID_JSON', 'Expected JSON text.');
    requireThat(text.length <= policy.maxBytes && utf8Length(text) <= policy.maxBytes, 'TOO_LARGE', 'Design exceeds the JSON byte limit.');
    let at = 0, nodes = 0;
    const numberPattern = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
    function bad() { throw new PersistenceError('INVALID_JSON', 'Malformed JSON.', { offset: at }); }
    function space() { while (at < text.length && /[\t\r\n ]/.test(text[at])) at++; }
    function readString(isKey = false) {
      if (text[at] !== '"') bad();
      const start = at++; let closed = false;
      while (at < text.length) {
        const c = text.charCodeAt(at++);
        if (c === 34) { closed = true; break; }
        if (c < 32) bad();
        if (c === 92) {
          const escape = text[at++];
          if (escape === 'u') { if (!/^[0-9a-fA-F]{4}$/.test(text.slice(at, at + 4))) bad(); at += 4; }
          else if (!'"\\/bfnrt'.includes(escape ?? '\u0000')) bad();
        }
        requireThat(at - start <= policy.maxStringLength * 6 + 2, 'STRING_TOO_LONG', 'Design string is too long.');
      }
      if (!closed) bad();
      let s; try { s = JSON.parse(text.slice(start, at)); } catch { bad(); }
      requireThat(s.length <= (isKey ? policy.maxKeyLength : policy.maxStringLength), 'STRING_TOO_LONG', 'Design string is too long.');
      if (isKey) keyAllowed(s, policy);
      return s;
    }
    function value(depth) {
      space();
      requireThat(depth <= policy.maxDepth, 'TOO_DEEP', 'Design is nested too deeply.');
      requireThat(++nodes <= policy.maxNodes, 'TOO_COMPLEX', 'Design contains too many values.');
      if (text[at] === '"') return readString();
      if (text[at] === '{') {
        at++; space(); const out = {}, seen = new Set();
        if (text[at] === '}') { at++; return out; }
        while (at < text.length) {
          space(); const key = readString(true);
          requireThat(!seen.has(key), 'DUPLICATE_KEY', 'Duplicate JSON object key rejected.'); seen.add(key);
          requireThat(seen.size <= policy.maxObjectKeys, 'TOO_MANY_KEYS', 'Object has too many fields.');
          space(); if (text[at++] !== ':') bad();
          Object.defineProperty(out, key, { value: value(depth + 1), enumerable: true, configurable: true, writable: true });
          space(); if (text[at] === '}') { at++; return out; }
          if (text[at++] !== ',') bad();
        }
        bad();
      }
      if (text[at] === '[') {
        at++; space(); const out = [];
        if (text[at] === ']') { at++; return out; }
        while (at < text.length) {
          requireThat(out.length < policy.maxArrayLength, 'ARRAY_TOO_LONG', 'Array is too long.');
          out.push(value(depth + 1)); space();
          if (text[at] === ']') { at++; return out; }
          if (text[at++] !== ',') bad();
        }
        bad();
      }
      for (const [literal, result] of [['true', true], ['false', false], ['null', null]]) {
        if (text.startsWith(literal, at)) { at += literal.length; return result; }
      }
      numberPattern.lastIndex = at; const match = numberPattern.exec(text);
      if (!match) bad();
      at += match[0].length; const n = Number(match[0]); validNumber(n);
      requireThat(n !== 0 || !/[1-9]/.test(match[0].split(/[eE]/)[0]), 'NUMBER_UNDERFLOW', 'Number is too small to represent.');
      return n;
    }
    const result = value(0); space(); if (at !== text.length) bad(); return result;
  }
  const clone = value => parse(stringify(value));
  global.CCLDesignJSON = Object.freeze({ PersistenceError, requireThat, DEFAULT_LIMITS, parse, stringify, clone, utf8Length });
})(typeof window === 'object' ? window : globalThis);
