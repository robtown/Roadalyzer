/**
 * Local dev server: static Roadalyzer UI + legacy IowaMavricService API stubs.
 *
 *   npm start
 *   open http://localhost:3000
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const MOCKS = path.join(ROOT, 'mocks');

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

/** Dev-only mile extent when we have no RAMS-backed MinMax file. */
function stubMinMax(routeName) {
  if (routeName === 'I 29 N') {
    return [{ MIN: 0, MAX: 151.8 }];
  }
  return [{ MIN: 0, MAX: 100 }];
}

/** Dev-only LatLong along I-29 N corridor (not survey-accurate). */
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

/** Dev-only linear attributes for canvas2 (not survey data). */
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
  const third = max / 3;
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

function handleApi(pathname) {
  if (pathname === '/IowaMavricService_2.1/Service/Routes') {
    return readJsonFile(path.join(MOCKS, 'Routes.json'));
  }

  let match = pathname.match(
    /^\/IowaMavricService_2\.1\/Service\/XingFeatures\/([^/]+)\/([^/]+)\/([^/]+)\/([^/]+)$/
  );
  if (match) {
    const type = decodeURIComponent(match[1]);
    const routeName = normalizeRoute(match[2]);
    if (type === 'CULV' && routeName === 'I 29 N') {
      return readJsonFile(path.join(MOCKS, 'XingFeatures_CULV_I-29-N_0_151.8.json'));
    }
    return [];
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
    return stubElementInfo(match[1], routeName, maxMile);
  }

  return null;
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

  const pathname = new URL(req.url, `http://127.0.0.1:${PORT}`).pathname;
  const apiPayload = handleApi(pathname);

  if (apiPayload !== null) {
    sendJson(res, 200, apiPayload);
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Roadalyzer dev server: http://localhost:${PORT}`);
  console.log('  Confirmed mocks: Routes, XingFeatures/CULV/I 29 N');
  console.log('  Dev stubs: MinMaxValues, LatLong, ElementInfo (I 29 N → mocks/ElementInfo_I-29-N.json)');
});
