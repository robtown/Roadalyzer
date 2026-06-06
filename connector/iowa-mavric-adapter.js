/**
 * IowaMavricAdapter — maps Iowa DOT RAMS LRS REST services to legacy Roadalyzer JSON shapes.
 * See API_CONTRACT.md. Do not import from index.html / server.js until integration is intentional.
 */

const config = require('./config');
const { queryLayer, queryAllPages } = require('./rams-client');
const { fetchXingFeatures } = require('./xing-features');
const {
  toRamsRouteName,
  toLegacyRouteName,
  routeIdPrefix,
  pickPrimaryRouteId,
} = require('./route-names');

function routeIdWhere(routeId) {
  const id = escapeSql(routeId);
  return `ROUTE_ID = '${id}'`;
}

function layerUrl(layerId) {
  return `${config.rams.lrsFeatureServerUrl}/${layerId}`;
}

function escapeSql(value) {
  return String(value).replace(/'/g, "''");
}

function measureOverlapWhere(routeId, mileStart, mileEnd) {
  const start = Number(mileStart);
  const end = Number(mileEnd);
  return (
    `${routeIdWhere(routeId)}` +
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
   * @returns {Promise<{legacyName, ramsName, routeId, idPrefix, segments}>}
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

    const allSegments = segments.map((f) => f.attributes);
    const routeId = pickPrimaryRouteId(allSegments);
    const primarySegments = allSegments.filter((s) => s.ROUTE_ID === routeId);
    const resolved = {
      legacyName,
      ramsName,
      routeId,
      idPrefix: routeIdPrefix(routeId),
      segments: primarySegments.length ? primarySegments : allSegments,
    };
    this._routeCache.set(legacyName, resolved);
    return resolved;
  }

  /** @returns {Promise<Array<{ROUTE_NAME: string}>>} */
  async getRoutes() {
    // Layer 76 does not support returnDistinctValues; filter I/U/S state routes and dedupe.
    const where =
      "(ROUTE_NAME LIKE 'STATE OF IOWA, I %' OR " +
      "ROUTE_NAME LIKE 'STATE OF IOWA, US %' OR " +
      "ROUTE_NAME LIKE 'STATE OF IOWA, IA %')";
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
    const start = Number(mileStart);
    const end = Number(mileEnd);
    const where =
      `${routeIdWhere(route.routeId)}` +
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
  async getElementInfo(elementId, routeName, mileStart, mileEnd) {
    const layerDef = this.config.elementInfoLayers[elementId];
    if (!layerDef) {
      return [{ DATA: [] }];
    }

    const route = await this.resolveRoute(routeName);
    const routeMin = Math.min(...route.segments.map((s) => s.FROM_MEASURE));
    const routeMax = Math.max(...route.segments.map((s) => s.TO_MEASURE));
    const start =
      mileStart != null && !Number.isNaN(Number(mileStart)) ? Number(mileStart) : routeMin;
    const end =
      mileEnd != null && !Number.isNaN(Number(mileEnd)) ? Number(mileEnd) : routeMax;
    const where = measureOverlapWhere(route.routeId, start, end);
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
    const route = await this.resolveRoute(routeName);
    return fetchXingFeatures(this.config, type, route, mileStart, mileEnd);
  }
}

module.exports = IowaMavricAdapter;
