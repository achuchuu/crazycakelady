/* PROPOSED W1/W3 contract. Not loaded by production; owner integration is required.
 * This validates counts only. W3 must still validate the complete design schema.
 * Do not change the ceiling until the documented acceptance gates and owner approval pass. */
(function (global) {
  'use strict';
  const policy = Object.freeze({version:1, productionCeiling:20, approvedIncrease:null,
    status:'Inherited ceiling; end-to-end capacity certification pending'});
  function inspectCount(count) {
    if (!Number.isSafeInteger(count) || count < 0)
      return {ok:false, code:'INVALID_DECORATION_COUNT', count, limit:policy.productionCeiling,
        message:'The decoration count must be a non-negative whole number.'};
    if (count > policy.productionCeiling)
      return {ok:false, code:'DECORATION_CAPACITY_EXCEEDED', count, limit:policy.productionCeiling,
        message:'This design has ' + count + ' decorations; the current limit is ' + policy.productionCeiling + '. No pieces were removed and your current design was not changed.'};
    return {ok:true, code:'OK', count, limit:policy.productionCeiling, message:''};
  }
  function inspectDesign(design) {
    if (!design || typeof design !== 'object' || Array.isArray(design)
      || (design.decorations !== undefined && !Array.isArray(design.decorations)))
      return {ok:false, code:'INVALID_DESIGN', message:'The design must contain a valid decorations array.'};
    // Omitted decorations remain compatible with legacy partial/reset states.
    return inspectCount(design.decorations === undefined ? 0 : design.decorations.length);
  }
  function assertDesign(design) {
    const result = inspectDesign(design);
    if (!result.ok) {
      const error = new RangeError(result.message);
      error.code = result.code; error.count = result.count; error.limit = result.limit;
      throw error;
    }
    return result;
  }
  const api = Object.freeze({policy, inspectCount, inspectDesign, assertDesign});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.DecorationCapacity = api;
})(typeof window === 'undefined' ? globalThis : window);
