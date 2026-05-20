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

module.exports = {
  RAMS_PREFIX,
  toRamsRouteName,
  toLegacyRouteName,
  routeIdPrefix,
};
