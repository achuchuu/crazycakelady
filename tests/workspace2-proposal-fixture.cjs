/* PROPOSAL ONLY. Applies a proposed owner change to a string in an isolated test
 * context, never to js/decoration-placement.js or js/cake-renderer.js on disk. */
const assert = require('node:assert/strict');
function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, 'proposal must be reviewed against its exact baseline');
  return source.replace(before, after);
}
function placementProposal(source) {
  const start = source.indexOf('    if (state.message) {');
  const end = source.indexOf('    return place;', start);
  assert.ok(start > 0 && end > start);
  const previous = source.slice(start, end);
  source = source.slice(0, start) + `    if (state.message) {
      const message = global.CakeDetails?.messageGeometry?.(state);
      if (message?.body) place.blockers.push({ body: message.body });
      else {
` + previous.slice(previous.indexOf('\n') + 1, previous.lastIndexOf('    }')).split('\n')
      .map(line => line ? '  ' + line : line).join('\n') + `      }
    }
` + source.slice(end);
  source = replaceOnce(source, '  function explain(reason) {', `  // Proposal for Workspace 1: reuse the same occupied boxes and tier tests.
  // A result with an 'attachment' property is successful, including legacy null.
  function validateMessage(state, attachment = state.messageAttachment, { options } = {}) {
    if (!global.CakeDetails?.messageGeometry) return { reason: 'unavailable' };
    if (!state.message) return { attachment: null };
    const candidate = { ...state, messageAttachment: attachment };
    const shape = global.CakeDetails.messageGeometry(candidate);
    if (!shape?.body || shape.reason) return { reason: shape?.reason || 'unsupported' };
    const scene = makeScene({ ...candidate, message: '' }, undefined, options);
    if (scene.stack.slice(0, scene.tiers + 1).some((tier, index) =>
      index !== shape.tier && intersectsTier(shape.body, tier))) return { reason: 'surface' };
    if (scene.blockers.some(other => boxesOverlap(shape.body, other.body))) return { reason: 'occupied' };
    return { attachment: shape.attachment };
  }

  function explain(reason) {
    if (reason === 'missing-tier') return 'That message tier no longer exists. Choose another tier before changing the cake.';
    if (reason === 'invalid-message-attachment') return 'The message placement could not be read. The current design has not been changed.';
    if (reason === 'unavailable') return 'Message placement validation is unavailable. The current design has not been changed.';`);
  return replaceOnce(source, 'Object.freeze({ validate, find, explain })', 'Object.freeze({ validate, find, explain, validateMessage })');
}
function rendererProposal(source) {
  return replaceOnce(source,
    'messageLettering:state.messageLettering,messageColor:state.messageColor,surfaceColor:',
    'messageLettering:state.messageLettering,messageColor:state.messageColor,messageAttachment:state.messageAttachment,tierColors,color:normalizeColor(state.color) || this.color,surfaceColor:');
}
module.exports = { placementProposal, rendererProposal };
