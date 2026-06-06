/**
 * Map legacy Roadalyzer ROUTE_NAME ("I 29 N") to RAMS LRS names ("STATE OF IOWA, I 29 N").
 */

const RAMS_PREFIX = 'STATE OF IOWA, ';

function toRamsRouteName(legacyRouteName) {
  const name = String(legacyRouteName || '').trim();
  if (!name || name === 'Select a Route') {
    return null;
  }
  if (name.startsWith(RAMS_PREFIX)) {
    return name;
  }
  return RAMS_PREFIX + name;
}

function toLegacyRouteName(ramsRouteName) {
  const name = String(ramsRouteName || '').trim();
  if (name.startsWith(RAMS_PREFIX)) {
    return name.slice(RAMS_PREFIX.length).trim();
  }
  return name;
}

/** ROUTE_ID like S001910029N3250 → prefix S001910029N for event-layer queries */
function routeIdPrefix(routeId) {
  const id = String(routeId || '');
  const m = id.match(/^(.+[NSEW])\d+$/);
  return m ? m[1] : id;
}

/**
 * RAMS returns several ROUTE_ID rows per ROUTE_NAME (concurrencies, ramps).
 * Pick the mainline: starts near mile 0 and has the longest extent.
 */
function pickPrimaryRouteId(segments) {
  if (!segments || !segments.length) {
    return null;
  }
  const byId = {};
  for (const seg of segments) {
    const id = seg.ROUTE_ID || seg.attributes?.ROUTE_ID;
    if (!id) {
      continue;
    }
    const from = seg.FROM_MEASURE ?? seg.attributes?.FROM_MEASURE;
    const to = seg.TO_MEASURE ?? seg.attributes?.TO_MEASURE;
    if (!byId[id]) {
      byId[id] = { min: Infinity, max: -Infinity };
    }
    byId[id].min = Math.min(byId[id].min, from, to);
    byId[id].max = Math.max(byId[id].max, from, to);
  }
  let candidates = Object.entries(byId).filter(([, span]) => span.min < 1);
  if (!candidates.length) {
    candidates = Object.entries(byId);
  }
  candidates.sort((a, b) => b[1].max - a[1].max);
  return candidates[0][0];
}

module.exports = {
  RAMS_PREFIX,
  toRamsRouteName,
  toLegacyRouteName,
  routeIdPrefix,
  pickPrimaryRouteId,
};
