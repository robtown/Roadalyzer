/**
 * Iowa DOT RAMS / LRS endpoints for the Roadalyzer legacy API adapter.
 * Not wired into the UI — used by connector/ and scripts/test-connector.js only.
 */
module.exports = {
  rams: {
    allRoutesUrl:
      'https://gis.iowadot.gov/agshost/rest/services/RAMS/All_Routes/FeatureServer/0',
    lrsFeatureServerUrl:
      'https://gis.iowadot.gov/rams/rest/services/lrs/FeatureServer',
    /** Routes State Signed — has ROUTE_NAME aligned with legacy list (with prefix). */
    routesLayerId: 76,
    calibrationLayerId: 25,
  },
  /** Legacy ElementInfo id → LRS event layer */
  elementInfoLayers: {
    1: { layerId: 121, valueField: 'MAINTENANCE_COST_CENTER' },
    2: { layerId: 126, valueField: 'LAYER_YEAR' },
    4: { layerId: 34, valueField: 'MEDIAN_TYPE' },
    5: { layerId: 58, valueField: 'MEDIAN_WIDTH' },
    8: null,
    9: { layerId: 29, valueField: 'SURFACE_TYPE' },
    10: { layerId: 97, valueField: 'NUMBER_LANES' },
  },
  /** Legacy XingFeatures type → not yet mapped to a live asset layer */
  xingFeatureLayers: {},
  query: {
    maxRecordCount: 2000,
    outSR: 4326,
  },
};
