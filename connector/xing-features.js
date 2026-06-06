/**
 * Legacy XingFeatures → Iowa DOT RAMS / Maintenance asset layers.
 */

const { queryAllPages } = require('./rams-client');
function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

function routeIdWhere(routeId) {
  return `ROUTE_ID = '${escapeSql(routeId)}'`;
}

function mileRangeWhere(mileField, mileStart, mileEnd) {
  const start = Number(mileStart);
  const end = Number(mileEnd);
  return `${mileField} >= ${start} AND ${mileField} <= ${end}`;
}

function overlapWhere(mileStart, mileEnd) {
  const start = Number(mileStart);
  const end = Number(mileEnd);
  return `FROM_MEASURE < ${end} AND TO_MEASURE > ${start}`;
}

function str(val) {
  if (val == null) {
    return '';
  }
  return String(val);
}

function mileFrom(attrs, preferField) {
  const raw = attrs[preferField] ?? attrs.FROM_MEASURE ?? attrs.MEASURE ?? attrs.MILE_POST;
  const n = parseFloat(raw);
  return Number.isNaN(n) ? null : n;
}

/** Maintenance culvert PLACEMENT (0–2) → legacy D_CULV_PLACEMENT_TY_ID ("1"–"5"). */
function mapCulvertPlacement(placement) {
  const p = Number(placement);
  if (p === 1) {
    return '3';
  }
  if (p === 2) {
    return '4';
  }
  return '2';
}

function mapCulvert(attrs, legacyRouteName) {
  const mile = mileFrom(attrs, 'MILE_POST') ?? mileFrom(attrs, 'FROM_MEASURE');
  if (mile == null) {
    return null;
  }
  const shape = str(attrs.SHAPE_SUBTYPE);
  const material = str(attrs.MATERIAL);
  const featureName = [shape, material].filter(Boolean).join(',') || 'Culvert';

  return {
    ID: str(attrs.CULVERT_ID || attrs.OBJECTID),
    REFPT: String(mile),
    MILEPOST: String(mile),
    ROUTE_NAME: legacyRouteName,
    FEATURE_NAME: featureName,
    CULV_LENGTH_FT: str(attrs.LENGTH || ''),
    D_CULV_PLACEMENT_TY_ID: mapCulvertPlacement(attrs.PLACEMENT),
    ASSET_BASE_ID: str(attrs.CULVERT_ID || ''),
    CULV_LENGTH_FLG: attrs.LENGTH != null ? '1' : '0',
    D_ORIG_DATA_SOURCE_ID: '2',
    CROSS_ST_NM: '',
    CROSS_ST_NUM: '',
    NUM_BARRELS: str(attrs.BARRELS || '0'),
    STATION: str(attrs.STATION || ''),
    SKEW_FLG: attrs.SKEWED ? '1' : '0',
    LOCATION_CMT: str(attrs.LOCATION_DESCRIPTION || ''),
    PROJECT_ID: str(attrs.PROJECT_NUMBER || '0'),
  };
}

function mapPointFeature(attrs, legacyRouteName, idField, labelField) {
  const mile = mileFrom(attrs, 'MEASURE') ?? mileFrom(attrs, 'FROM_MEASURE') ?? mileFrom(attrs, 'START_POST');
  if (mile == null) {
    return null;
  }
  const id = str(attrs[idField] || attrs.OBJECTID || attrs.CROSSINGID || attrs.FHWA_NUMBER);
  const label = str(attrs[labelField] || attrs.FEATURE_NAME || attrs.DESCRIPTION_FEATURE_CROSS || id);

  return {
    ID: id,
    REFPT: String(mile),
    MILEPOST: String(mile),
    ROUTE_NAME: legacyRouteName,
    FEATURE_NAME: label,
  };
}

function mapCountyLine(attrs, legacyRouteName) {
  const mile = parseFloat(attrs.FROM_MEASURE);
  if (Number.isNaN(mile)) {
    return null;
  }
  return {
    ID: str(attrs.OBJECTID),
    REFPT: String(mile),
    MILEPOST: String(mile),
    ROUTE_NAME: legacyRouteName,
    FEATURE_NAME: 'County line',
  };
}

async function queryCulverts(config, route, mileStart, mileEnd) {
  const layerUrl = `${config.maintenance.culvertsFeatureServerUrl}/${config.maintenance.culvertsLayerId}`;
  const where =
    `${routeIdWhere(route.routeId)} AND ` +
    mileRangeWhere('FROM_MEASURE', mileStart, mileEnd);
  const fields =
    'CULVERT_ID,MILE_POST,FROM_MEASURE,LENGTH,PLACEMENT,SHAPE_SUBTYPE,MATERIAL,LOCATION_DESCRIPTION,BARRELS,STATION,SKEWED,PROJECT_NUMBER,OBJECTID';

  const features = await queryAllPages(
    layerUrl,
    { where, outFields: fields, returnGeometry: false },
    config.query.maxRecordCount
  );

  return features
    .map((f) => mapCulvert(f.attributes, route.legacyName))
    .filter(Boolean);
}

async function queryLrsPoints(config, layerId, route, mileStart, mileEnd, mapFn) {
  const layerUrl = `${config.rams.lrsFeatureServerUrl}/${layerId}`;
  const where =
    `${routeIdWhere(route.routeId)} AND ` +
    mileRangeWhere('MEASURE', mileStart, mileEnd);

  const features = await queryAllPages(
    layerUrl,
    { where, outFields: '*', returnGeometry: false },
    config.query.maxRecordCount
  );

  return features.map((f) => mapFn(f.attributes, route.legacyName)).filter(Boolean);
}

async function queryCountyLines(config, route, mileStart, mileEnd) {
  const layerUrl = `${config.rams.lrsFeatureServerUrl}/${config.rams.countyNumberLayerId}`;
  const where =
    `${routeIdWhere(route.routeId)} AND ` + overlapWhere(mileStart, mileEnd);

  const features = await queryAllPages(
    layerUrl,
    {
      where,
      outFields: 'OBJECTID,FROM_MEASURE,TO_MEASURE',
      returnGeometry: false,
      orderByFields: 'FROM_MEASURE',
    },
    config.query.maxRecordCount
  );

  const seen = new Set();
  const rows = [];
  for (const f of features) {
    const mile = parseFloat(f.attributes.FROM_MEASURE);
    if (Number.isNaN(mile) || mile < mileStart || mile > mileEnd) {
      continue;
    }
    const key = mile.toFixed(4);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const row = mapCountyLine(f.attributes, route.legacyName);
    if (row) {
      rows.push(row);
    }
  }
  return rows;
}

async function queryInterchanges(config, route, mileStart, mileEnd) {
  const layerUrl = `${config.maintenance.interstateCrossoverFeatureServerUrl}/${config.maintenance.interstateCrossoverLayerId}`;
  const where =
    `${routeIdWhere(route.routeId)} AND ` +
    mileRangeWhere('FROM_MEASURE', mileStart, mileEnd);

  const features = await queryAllPages(
    layerUrl,
    {
      where,
      outFields: 'OBJECTID,START_POST,FROM_MEASURE,TYPE,CROSSOVER_USE',
      returnGeometry: false,
    },
    config.query.maxRecordCount
  );

  return features
    .map((f) =>
      mapPointFeature(
        f.attributes,
        route.legacyName,
        'OBJECTID',
        'TYPE'
      )
    )
    .filter(Boolean);
}

async function queryStructures(config, route, mileStart, mileEnd) {
  const layerUrl = `${config.rams.lrsFeatureServerUrl}/${config.rams.structureControlLayerId}`;
  const where =
    `${routeIdWhere(route.routeId)} AND ` +
    mileRangeWhere('MEASURE', mileStart, mileEnd);

  const features = await queryAllPages(
    layerUrl,
    {
      where,
      outFields: 'FHWA_NUMBER,MEASURE,FACILITY_CARRIED,BRIDGE_ID',
      returnGeometry: false,
    },
    config.query.maxRecordCount
  );

  return features
    .map((f) =>
      mapPointFeature(
        f.attributes,
        route.legacyName,
        'FHWA_NUMBER',
        'FACILITY_CARRIED'
      )
    )
    .filter(Boolean);
}

async function queryRailCrossings(config, route, mileStart, mileEnd) {
  return queryLrsPoints(
    config,
    config.rams.railroadCrossingsLayerId,
    route,
    mileStart,
    mileEnd,
    (attrs, legacyName) =>
      mapPointFeature(attrs, legacyName, 'CROSSINGID', 'STREET')
  );
}

async function queryMileMarkers(config, route, mileStart, mileEnd) {
  return queryLrsPoints(
    config,
    config.rams.referencePostsLayerId,
    route,
    mileStart,
    mileEnd,
    (attrs, legacyName) =>
      mapPointFeature(attrs, legacyName, 'REFERENCE_POST_NAME', 'REFERENCE_POST_VALUE')
  );
}

/**
 * @param {object} config
 * @param {string} type - COLN, INT, RRXNG, BRDG, STRM, MILEMARKER, CULV
 * @param {{ legacyName, routeId }} route
 */
async function fetchXingFeatures(config, type, route, mileStart, mileEnd) {
  switch (type) {
    case 'CULV':
      return queryCulverts(config, route, mileStart, mileEnd);
    case 'INT':
      return queryInterchanges(config, route, mileStart, mileEnd);
    case 'RRXNG':
      return queryRailCrossings(config, route, mileStart, mileEnd);
    case 'BRDG':
      return queryStructures(config, route, mileStart, mileEnd);
    case 'MILEMARKER':
      return queryMileMarkers(config, route, mileStart, mileEnd);
    case 'COLN':
      return queryCountyLines(config, route, mileStart, mileEnd);
    case 'STRM':
      return [];
    default:
      return [];
  }
}

module.exports = {
  fetchXingFeatures,
  mapCulvert,
  mapPointFeature,
};
