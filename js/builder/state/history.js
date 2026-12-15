// keeps past designs for undo and redo
import { copy } from './validate.js';

// cap the number of complete cakes kept in memory
const MAX_HISTORY = 50;
const arrangementEdit = Symbol('arrangement');

function arrangements() { return history[historyIndex].arrangements || []; }
let history = [], historyIndex = 0, lastTap;

function startHistory(state, selectedId) {
  history = [{ design: copy(state), selectedId }];
  historyIndex = 0;
}

// keep the selection with the cake it belongs to
function remember(next, nextId, options, previous, changes, revision) {
  history[historyIndex].selectedId = previous.selectedId;
  if (options.fromHistory) {
    history = history.slice(0, historyIndex + 1);
    history[historyIndex] = { design: copy(next), selectedId: nextId };
  } else {
    history = history.slice(0, historyIndex + 1);
    const edit = options[arrangementEdit];
    const retained = edit === null || changes.structural ? [] : arrangements().filter(group =>
      !group.ids.some(id => changes.decorationIds.includes(id) || edit?.replace.includes(id)));
    if (edit?.ids.length) retained.push({ ids: edit.ids, recipe: edit.recipe });
    // merge taps on the same tile less than 600 milliseconds apart
    const now = Date.now();
    const merge = options.tile && lastTap?.type === options.tile &&
      lastTap.revision === previous.revision && now - lastTap.time < 600;
    const entry = { design: copy(next), selectedId: nextId, arrangements: retained };
    if (merge) history[historyIndex] = entry;
    else history.push(entry);
    lastTap = options.tile ? { type: options.tile, revision, time: now } : null;
    if (history.length > MAX_HISTORY) history.shift();
    historyIndex = history.length - 1;
  }
}

function clearArrangements() { history[historyIndex].arrangements = []; }

function historyStatus(interaction) {
  return {
    undo: historyIndex,
    redo: history.length - historyIndex - 1,
    limit: MAX_HISTORY,
    canUndo: Boolean(interaction) || historyIndex > 0,
    canRedo: Boolean(interaction) || historyIndex < history.length - 1
  };
}

// keep the current place if a saved step cannot be restored
function moveHistory(delta, restore) {
  lastTap = null;
  const entry = history[historyIndex + delta];
  if (!entry) return false;
  historyIndex += delta;
  try { restore(copy(entry.design), entry.selectedId); } catch (error) { historyIndex -= delta; throw error; }
  return true;
}

export {
  startHistory, historyStatus, MAX_HISTORY, arrangementEdit, clearArrangements, remember,
  moveHistory, arrangements
};
