// shows the latest summary when the cake changes
import { summarize } from '../../logic/summary.js';
import { state } from '../../state/store.js';
import { setText } from '../feedback.js';

function renderSummary() {
  const { current, ...labels } = summarize(state);
  for (const [key, value] of Object.entries(labels)) {
    setText(document.getElementById('cake-summary-' + key), value);
  }
  setText(document.getElementById('cake-current-summary'), current);
}

export { renderSummary };
