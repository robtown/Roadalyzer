/**

 * Iowa DOT RAMS / LRS endpoints for the Roadalyzer legacy API adapter.

 */

module.exports = {

  rams: {

    allRoutesUrl:

      'https://gis.iowadot.gov/agshost/rest/services/RAMS/All_Routes/FeatureServer/0',

    lrsFeatureServerUrl:

      'https://gis.iowadot.gov/rams/rest/services/lrs/FeatureServer',

    routesLayerId: 76,

    calibrationLayerId: 25,

    referencePostsLayerId: 98,

    railroadCrossingsLayerId: 124,

    structureControlLayerId: 110,

    countyNumberLayerId: 43,

  },

  maintenance: {

    culvertsFeatureServerUrl:

      'https://gis.iowadot.gov/agshost/rest/services/Maintenance/Culverts_Data/FeatureServer',

    culvertsLayerId: 0,

    interstateCrossoverFeatureServerUrl:

      'https://gis.iowadot.gov/agshost/rest/services/Maintenance/Interstate_Crossover/FeatureServer',

    interstateCrossoverLayerId: 0,

  },

  elementInfoLayers: {

    1: { layerId: 121, valueField: 'MAINTENANCE_COST_CENTER' },

    2: { layerId: 126, valueField: 'LAYER_YEAR' },

    4: { layerId: 34, valueField: 'MEDIAN_TYPE' },

    5: { layerId: 58, valueField: 'MEDIAN_WIDTH' },

    8: null,

    9: { layerId: 29, valueField: 'SURFACE_TYPE' },

    10: { layerId: 97, valueField: 'NUMBER_LANES' },

  },

  query: {

    maxRecordCount: 2000,

    outSR: 4326,

  },

};


