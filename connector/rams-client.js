/**
 * Minimal ArcGIS REST FeatureServer client (no dependencies).
 */

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || JSON.stringify(data.error));
  }
  return data;
}

function buildQueryUrl(layerUrl, params) {
  const q = new URLSearchParams({ f: 'json', ...params });
  return `${layerUrl}/query?${q.toString()}`;
}

/**
 * @param {string} layerUrl - e.g. .../FeatureServer/76
 * @param {object} options
 */
async function queryLayer(layerUrl, options = {}) {
  const {
    where = '1=1',
    outFields = '*',
    returnGeometry = false,
    outSR,
    orderByFields,
    resultRecordCount,
    resultOffset,
    returnDistinctValues,
    geometry,
    geometryType = 'esriGeometryEnvelope',
    inSR,
    spatialRel = 'esriSpatialRelIntersects',
  } = options;

  const params = {
    where,
    outFields,
    returnGeometry: returnGeometry ? 'true' : 'false',
  };
  if (outSR != null) params.outSR = String(outSR);
  if (orderByFields) params.orderByFields = orderByFields;
  if (resultRecordCount != null) params.resultRecordCount = String(resultRecordCount);
  if (resultOffset != null) params.resultOffset = String(resultOffset);
  if (returnDistinctValues) params.returnDistinctValues = 'true';
  if (geometry) {
    params.geometry = JSON.stringify(geometry);
    params.geometryType = geometryType;
    params.inSR = String(inSR != null ? inSR : outSR || 4326);
    params.spatialRel = spatialRel;
  }

  const url = buildQueryUrl(layerUrl, params);
  const data = await fetchJson(url);
  return data.features || [];
}

async function queryAllPages(layerUrl, options, pageSize = 2000) {
  const features = [];
  let offset = 0;
  for (;;) {
    const batch = await queryLayer(layerUrl, {
      ...options,
      resultRecordCount: pageSize,
      // ArcGIS offset param
      ...(offset ? { resultOffset: offset } : {}),
    });
    features.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
    offset += batch.length;
    if (offset > 50000) {
      break;
    }
  }
  return features;
}

module.exports = {
  fetchJson,
  buildQueryUrl,
  queryLayer,
  queryAllPages,
};
