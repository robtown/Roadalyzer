/**
 * Local dev server: static Roadalyzer UI + IowaMavricService API.
 *
 *   npm start              → live Iowa RAMS (connector/)
 *   npm run start:mock     → local mocks/stubs only
 *
 *   open http://localhost:3000
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const MOCKS = path.join(ROOT, 'mocks');
const USE_MOCKS = process.env.ROADALYZER_USE_MOCKS === '1';
const USE_LIVE = !USE_MOCKS;

let liveAdapter = null;
if (USE_LIVE) {
  const { IowaMavricAdapter } = require('./connector');
  liveAdapter = new IowaMavricAdapter();
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendText(res, status, body, contentType) {
  res.writeHead(status, {
    'Content-Type': contentType,
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function normalizeRoute(routeSegment) {
  return decodeURIComponent(routeSegment).replace(/\s+/g, ' ').trim();
}

function stubMinMax(routeName) {
  if (routeName === 'I 29 N') {
    return [{ MIN: 0, MAX: 151.8 }];
  }
  return [{ MIN: 0, MAX: 100 }];
}

function stubLatLong(routeName, minMile, maxMile) {
  if (routeName !== 'I 29 N') {
    return [];
  }
  const min = Number(minMile);
  const max = Number(maxMile);
  const start = { x: -96.35, y: 42.5 };
  const end = { x: -95.75, y: 40.35 };
  const steps = 40;
  const span = max - min;
  const points = [];
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const m = min + span * t;
    points.push({
      X: start.x + (end.x - start.x) * t,
      Y: start.y + (end.y - start.y) * t,
      M: Math.round(m * 1000) / 1000,
    });
  }
  return points;
}

let elementInfoMocks = null;

function loadElementInfoMocks() {
  if (!elementInfoMocks) {
    elementInfoMocks = readJsonFile(path.join(MOCKS, 'ElementInfo_I-29-N.json'));
  }
  return elementInfoMocks;
}

function stubElementInfo(elementId, routeName, maxMile) {
  const id = String(elementId);
  if (routeName === 'I 29 N') {
    const mocks = loadElementInfoMocks();
    if (mocks[id] && Array.isArray(mocks[id].DATA)) {
      return [{ DATA: mocks[id].DATA }];
    }
    return [{ DATA: [] }];
  }

  const max = Number(maxMile) || 100;
  const samples = {
    1: [552000, 554000, 556000],
    2: [1980, 1995, 2010],
    4: [0, 2, 4],
    5: [24, 48, 72],
    8: [45, 65, 85],
    9: [1, 22, 52],
    10: [2, 4, 4],
  };
  const values = samples[id];
  if (!values) {
    return [{ DATA: [] }];
  }
  const breaks = [0, max / 3, (2 * max) / 3, max];
  const data = values.map((val, i) => ({
    REFPT: breaks[i],
    ENDREFPT: breaks[i + 1],
    ELEM_VALUE: val,
  }));
  return [{ DATA: data }];
}

function mockXingFeaturesFromFile(type, routeName, mileStart, mileEnd) {
  if (type === 'CULV' && routeName === 'I 29 N') {
    const file = path.join(
      MOCKS,
      `XingFeatures_CULV_I-29-N_${mileStart}_${mileEnd}.json`
    );
    if (fs.existsSync(file)) {
      return readJsonFile(file);
    }
    const fallback = path.join(MOCKS, 'XingFeatures_CULV_I-29-N_0_151.8.json');
    if (fs.existsSync(fallback)) {
      const all = readJsonFile(fallback);
      const start = Number(mileStart);
      const end = Number(mileEnd);
      return all.filter((row) => {
        const m = Number(row.REFPT != null ? row.REFPT : row.MEASURE);
        return m >= start && m <= end;
      });
    }
  }
  return [];
}

async function handleApiLive(pathname, searchParams) {
  if (pathname === '/api/status') {
    return {
      mode: 'live',
      source: liveAdapter.config.rams.lrsFeatureServerUrl,
    };
  }

  if (pathname === '/IowaMavricService_2.1/Service/Routes') {
    return liveAdapter.getRoutes();
  }

  let match = pathname.match(
    /^\/IowaMavricService_2\.1\/Service\/XingFeatures\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/
  );
  if (match) {
    const type = decodeURIComponent(match[1]);
    const routeName = normalizeRoute(match[2]);
    const mileStart = match[3];
    const mileEnd = match[4];
    const data = await liveAdapter.getXingFeatures(
      type,
      routeName,
      mileStart,
      mileEnd
    );
    return data;
  }

  match = pathname.match(
    /^\/IowaMavricService\/IowaMavricService\.svc\/MinMaxValues\/(.+)$/
  );
  if (match) {
    return liveAdapter.getMinMaxValues(normalizeRoute(match[1]));
  }

  match = pathname.match(
    /^\/IowaMavricService\/IowaMavricService\.svc\/LatLong\/([^/]+)\/([^/]+)\/([^/]+)$/
  );
  if (match) {
    return liveAdapter.getLatLong(
      normalizeRoute(match[1]),
      match[2],
      match[3]
    );
  }

  match = pathname.match(
    /^\/IowaMavricService_2\.1\/Service\/ElementInfo\/(\d+)\/(.+)$/
  );
  if (match) {
    const routeName = normalizeRoute(match[2]);
    const mileStart = searchParams.get('mileStart');
    const mileEnd = searchParams.get('mileEnd');
    return liveAdapter.getElementInfo(
      match[1],
      routeName,
      mileStart,
      mileEnd
    );
  }

  return undefined;
}

function handleApiMock(pathname, searchParams) {
  if (pathname === '/api/status') {
    return { mode: 'mock' };
  }

  if (pathname === '/IowaMavricService_2.1/Service/Routes') {
    return readJsonFile(path.join(MOCKS, 'Routes.json'));
  }

  let match = pathname.match(
    /^\/IowaMavricService_2\.1\/Service\/XingFeatures\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/
  );
  if (match) {
    const type = decodeURIComponent(match[1]);
    const routeName = normalizeRoute(match[2]);
    return mockXingFeaturesFromFile(
      type,
      routeName,
      match[3],
      match[4]
    );
  }

  match = pathname.match(
    /^\/IowaMavricService\/IowaMavricService\.svc\/MinMaxValues\/(.+)$/
  );
  if (match) {
    return stubMinMax(normalizeRoute(match[1]));
  }

  match = pathname.match(
    /^\/IowaMavricService\/IowaMavricService\.svc\/LatLong\/([^/]+)\/([^/]+)\/([^/]+)$/
  );
  if (match) {
    return stubLatLong(
      normalizeRoute(match[1]),
      match[2],
      match[3]
    );
  }

  match = pathname.match(
    /^\/IowaMavricService_2\.1\/Service\/ElementInfo\/(\d+)\/(.+)$/
  );
  if (match) {
    const routeName = normalizeRoute(match[2]);
    const minMax = stubMinMax(routeName);
    const maxMile = minMax[0] && minMax[0].MAX != null ? minMax[0].MAX : 100;
    let payload = stubElementInfo(match[1], routeName, maxMile);
    const mileStart = searchParams.get('mileStart');
    const mileEnd = searchParams.get('mileEnd');
    if (
      mileStart != null &&
      mileEnd != null &&
      payload[0] &&
      Array.isArray(payload[0].DATA)
    ) {
      const start = Number(mileStart);
      const end = Number(mileEnd);
      payload = [
        {
          DATA: payload[0].DATA.filter(
            (row) => row.ENDREFPT > start && row.REFPT < end
          ),
        },
      ];
    }
    return payload;
  }

  return undefined;
}

async function handleApi(pathname, searchParams) {
  if (USE_LIVE) {
    return handleApiLive(pathname, searchParams);
  }
  return handleApiMock(pathname, searchParams);
}

function safeFilePath(urlPath) {
  const relative = decodeURIComponent(urlPath.split('?')[0]);
  const resolved = path.normalize(path.join(ROOT, relative));
  if (!resolved.startsWith(ROOT)) {
    return null;
  }
  return resolved;
}

function serveStatic(req, res, urlPath) {
  let filePath = safeFilePath(urlPath === '/' ? '/index.html' : urlPath);
  if (!filePath) {
    sendText(res, 403, 'Forbidden', 'text/plain; charset=utf-8');
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    sendText(res, 404, 'Not Found', 'text/plain; charset=utf-8');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    sendText(res, 405, 'Method Not Allowed', 'text/plain; charset=utf-8');
    return;
  }

  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;

  if (pathname.startsWith('/IowaMavricService') || pathname === '/api/status') {
    handleApi(pathname, url.searchParams)
      .then((apiPayload) => {
        if (apiPayload === undefined) {
          sendText(res, 404, 'API Not Found', 'text/plain; charset=utf-8');
          return;
        }
        sendJson(res, 200, apiPayload);
      })
      .catch((err) => {
        console.error('API error', pathname, err.message);
        sendJson(res, 502, { error: err.message });
      });
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Roadalyzer dev server: http://localhost:${PORT}`);
  if (USE_LIVE) {
    console.log('  API mode: LIVE (Iowa RAMS via connector/)');
    console.log('  XingFeatures: live (CULV, INT, RRXNG, BRDG, MILEMARKER, COLN)');
    console.log('  Use ROADALYZER_USE_MOCKS=1 for mocks-only');
  } else {
    console.log('  API mode: MOCK (mocks/ + dev stubs)');
  }
});
