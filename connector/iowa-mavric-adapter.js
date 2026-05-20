/**
 * IowaMavricAdapter — maps Iowa DOT RAMS LRS REST services to legacy Roadalyzer JSON shapes.
 * See API_CONTRACT.md. Do not import from index.html / server.js until integration is intentional.
 */

const config = require('./config');
const { queryLayer, queryAllPages } = require('./rams-client');
const {
  toRamsRouteName,
  toLegacyRouteName,
  routeIdPrefix,
} = require('./route-names');

function layerUrl(layerId) {
  return `${config.rams.lrsFeatureServerUrl}/${layerId}`;
}

function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

function measureOverlapWhere(routeIdPrefixValue, mileStart, mileEnd) {
  const p = escapeSql(routeIdPrefixValue);
  const start = Number(mileStart);
  const end = Number(mileEnd);
  return (
    `ROUTE_ID LIKE '${p}%'` +
    ` AND FROM_MEASURE < ${end}` +
    ` AND TO_MEASURE > ${start}`
  );
}

class IowaMavricAdapter {
  constructor(options = {}) {
    this.config = { ...config, ...options };
    this._routeCache = new Map();
  }

  /**
   * Resolve legacy route name to RAMS segments (layer 76).
   * @returns {Promise<{legacyName, ramsName, idPrefix, segments}>}
   */
  async resolveRoute(legacyRouteName) {
    const legacyName = String(legacyRouteName || '').trim();
    if (this._routeCache.has(legacyName)) {
      return this._routeCache.get(legacyName);
    }

    const ramsName = toRamsRouteName(legacyName);
    if (!ramsName) {
      throw new Error(`Invalid route name: ${legacyRouteName}`);
    }

    const segments = await queryAllPages(
      layerUrl(this.config.rams.routesLayerId),
      {
        where: `ROUTE_NAME = '${escapeSql(ramsName)}'`,
        outFields: 'ROUTE_NAME,ROUTE_ID,FROM_MEASURE,TO_MEASURE',
        returnGeometry: false,
        orderByFields: 'FROM_MEASURE',
      },
      this.config.query.maxRecordCount
    );

    if (!segments.length) {
      throw new Error(
        `No RAMS route found for "${legacyName}" (looked up as "${ramsName}")`
      );
    }

    const idPrefix = routeIdPrefix(segments[0].attributes.ROUTE_ID);
    const resolved = {
      legacyName,
      ramsName,
      idPrefix,
      segments: segments.map((f) => f.attributes),
    };
    this._routeCache.set(legacyName, resolved);
    return resolved;
  }

  /** @returns {Promise<Array<{ROUTE_NAME: string}>>} */
  async getRoutes() {
    // Layer 76 does not support returnDistinctValues; filter I/U/S state routes and dedupe.
    const where =
      "(ROUTE_NAME LIKE 'STATE OF IOWA, I %' OR " +
      "ROUTE_NAME LIKE 'STATE OF IOWA, U %' OR " +
      "ROUTE_NAME LIKE 'STATE OF IOWA, S %')";
    const features = await queryAllPages(
      layerUrl(this.config.rams.routesLayerId),
      {
        where,
        outFields: 'ROUTE_NAME',
        returnGeometry: false,
      },
      this.config.query.maxRecordCount
    );

    const legacy = new Set();
    for (const f of features) {
      const name = toLegacyRouteName(f.attributes.ROUTE_NAME);
      if (name) {
        legacy.add(name);
      }
    }

    return Array.from(legacy)
      .sort()
      .map((ROUTE_NAME) => ({ ROUTE_NAME }));
  }

  /** @returns {Promise<Array<{MIN, MAX}>>} */
  async getMinMaxValues(routeName) {
    const route = await this.resolveRoute(routeName);
    let min = Infinity;
    let max = -Infinity;
    for (const seg of route.segments) {
      min = Math.min(min, seg.FROM_MEASURE);
      max = Math.max(max, seg.TO_MEASURE);
    }
    return [{ MIN: min, MAX: max }];
  }

  /** @returns {Promise<Array<{X, Y, M}>>} */
  async getLatLong(routeName, mileStart, mileEnd) {
    const route = await this.resolveRoute(routeName);
    const p = escapeSql(route.idPrefix);
    const start = Number(mileStart);
    const end = Number(mileEnd);
    const where =
      `ROUTE_ID LIKE '${p}%'` +
      ` AND MEASURE >= ${start}` +
      ` AND MEASURE <= ${end}`;
    const points = await queryAllPages(
      layerUrl(this.config.rams.calibrationLayerId),
      {
        where,
        outFields: 'ROUTE_ID,MEASURE',
        returnGeometry: true,
        outSR: this.config.query.outSR,
        orderByFields: 'MEASURE',
      },
      this.config.query.maxRecordCount
    );

    return points
      .map((f) => ({
        X: f.geometry.x,
        Y: f.geometry.y,
        M: f.attributes.MEASURE,
      }))
      .filter((p) => p.M >= mileStart && p.M <= mileEnd);
  }

  /**
   * LRS linear events → legacy ElementInfo DATA rows.
   * @returns {Promise<Array<{DATA: Array<{REFPT, ENDREFPT, ELEM_VALUE}>}>>}
   */
  async getElementInfo(elementId, routeName) {
    const layerDef = this.config.elementInfoLayers[elementId];
    if (!layerDef) {
      return [{ DATA: [] }];
    }

    const route = await this.resolveRoute(routeName);
    const min = Math.min(...route.segments.map((s) => s.FROM_MEASURE));
    const max = Math.max(...route.segments.map((s) => s.TO_MEASURE));
    const where = measureOverlapWhere(route.idPrefix, min, max);
    const valueField = layerDef.valueField;

    const features = await queryAllPages(
      layerUrl(layerDef.layerId),
      {
        where,
        outFields: `ROUTE_ID,FROM_MEASURE,TO_MEASURE,${valueField}`,
        returnGeometry: false,
        orderByFields: 'FROM_MEASURE',
      },
      this.config.query.maxRecordCount
    );

    const DATA = features.map((f) => {
      const a = f.attributes;
      return {
        REFPT: a.FROM_MEASURE,
        ENDREFPT: a.TO_MEASURE,
        ELEM_VALUE: a[valueField],
      };
    });

    return [{ DATA }];
  }

  /**
   * Crossing features — asset layers not mapped yet.
   * @returns {Promise<Array<object>>}
   */
  async getXingFeatures(type, routeName, mileStart, mileEnd) {
    if (!this.config.xingFeatureLayers[type]) {
      return [];
    }
    // Future: map CULV, INT, etc. to RAMS asset FeatureServer layers.
    return [];
  }
}

module.exports = IowaMavricAdapter;
