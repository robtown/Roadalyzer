#!/usr/bin/env node
/**
 * Exercise the live RAMS connector without touching index.html or server.js.
 *
 *   node scripts/test-connector.js
 *   node scripts/test-connector.js --route "I 29 N" --miles 0 50
 *   node scripts/test-connector.js --routes-only
 */

const { IowaMavricAdapter } = require('../connector');

function parseArgs(argv) {
  const args = { route: 'I 29 N', mileStart: 0, mileEnd: 50, routesOnly: false };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--route' && argv[i + 1]) {
      args.route = argv[++i];
    } else if (argv[i] === '--miles' && argv[i + 1] && argv[i + 2]) {
      args.mileStart = parseFloat(argv[++i]);
      args.mileEnd = parseFloat(argv[++i]);
    } else if (argv[i] === '--routes-only') {
      args.routesOnly = true;
    }
  }
  return args;
}

function sample(arr, n) {
  return arr.slice(0, n);
}

async function main() {
  const args = parseArgs(process.argv);
  const adapter = new IowaMavricAdapter();

  console.log('Roadalyzer live connector test');
  console.log('Source:', adapter.config.rams.lrsFeatureServerUrl);
  console.log('');

  const routes = await adapter.getRoutes();
  console.log(`Routes (legacy names): ${routes.length}`);
  console.log('  sample:', sample(routes.map((r) => r.ROUTE_NAME), 8).join(', '));
  console.log('');

  if (args.routesOnly) {
    return;
  }

  const route = args.route;
  console.log(`Route: ${route}`);

  const resolved = await adapter.resolveRoute(route);
  console.log(`  RAMS name: ${resolved.ramsName}`);
  console.log(`  ROUTE_ID prefix: ${resolved.idPrefix}`);
  console.log(`  segments: ${resolved.segments.length}`);
  console.log('');

  const minMax = await adapter.getMinMaxValues(route);
  console.log('MinMaxValues:', JSON.stringify(minMax));
  console.log('');

  const latLong = await adapter.getLatLong(route, args.mileStart, args.mileEnd);
  console.log(`LatLong (${args.mileStart}–${args.mileEnd}): ${latLong.length} points`);
  console.log('  first:', JSON.stringify(sample(latLong, 2)));
  console.log('  last:', JSON.stringify(latLong.length ? latLong[latLong.length - 1] : null));
  console.log('');

  for (const id of [1, 2, 4, 5, 9, 10]) {
    const info = await adapter.getElementInfo(id, route);
    const rows = info[0] && info[0].DATA ? info[0].DATA.length : 0;
    console.log(`ElementInfo/${id}: ${rows} segment(s)`);
    if (rows) {
      console.log('  sample:', JSON.stringify(sample(info[0].DATA, 2)));
    }
  }
  console.log('');

  for (const type of ['CULV', 'INT', 'RRXNG', 'BRDG', 'MILEMARKER', 'COLN']) {
    const items = await adapter.getXingFeatures(type, route, args.mileStart, args.mileEnd);
    console.log(`XingFeatures/${type}: ${items.length}`);
    if (items.length) {
      console.log('  sample:', JSON.stringify(items[0]));
    }
  }
  console.log('');
  console.log('Done.');
}

main().catch((err) => {
  console.error('Connector test failed:', err.message);
  process.exit(1);
});
