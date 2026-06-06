/**
 * Standalone Iowa RAMS → legacy IowaMavricService connector (not used by the UI yet).
 */
const config = require('./config');
const IowaMavricAdapter = require('./iowa-mavric-adapter');
const routeNames = require('./route-names');
const ramsClient = require('./rams-client');
const xingFeatures = require('./xing-features');

module.exports = {
  config,
  IowaMavricAdapter,
  routeNames,
  ramsClient,
  xingFeatures,
};
