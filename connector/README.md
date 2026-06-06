# Iowa RAMS live connector (standalone)

Maps [Iowa DOT RAMS LRS ArcGIS REST](https://gis.iowadot.gov/rams/rest/services/lrs/FeatureServer) responses into the legacy **IowaMavricService** JSON shapes documented in `API_CONTRACT.md`.

**Wired into `server.js` by default** (`npm start`). The UI still uses the same legacy URL paths; the server calls this connector. Use `npm run start:mock` for mocks-only.

## Quick test

```bash
node scripts/test-connector.js
node scripts/test-connector.js --route "I 29 N" --miles 0 50
node scripts/test-connector.js --routes-only
```

Requires Node 18+ (`fetch`).

## What works today

| Legacy API | RAMS source | Status |
|------------|-------------|--------|
| `GET /Routes` | LRS layer 76 `Routes State Signed` | Distinct `ROUTE_NAME` → legacy (`STATE OF IOWA, I 29 N` → `I 29 N`) |
| `GET /MinMaxValues/{route}` | Same layer, min/max `FROM_MEASURE` / `TO_MEASURE` on **primary** `ROUTE_ID` (excludes concurrency rows) | Per direction |
| `GET /LatLong/{route}/{min}/{max}` | Layer 25 `LRS_Calibration_Point` | `X`,`Y`,`M` from geometry + `MEASURE` |
| `GET /ElementInfo/{id}/{route}` | LRS event layers (see `config.js`) | Segments with `REFPT` / `ENDREFPT` / `ELEM_VALUE` |
| `GET /XingFeatures/...` | Maintenance + LRS (see below) | CULV, INT, RRXNG, BRDG, MILEMARKER, COLN |

## Route name mapping

Legacy list uses short names (`I 29 N`). RAMS uses prefixed names (`STATE OF IOWA, I 29 N`). The adapter converts between them in `route-names.js`.

## ElementInfo layer map

| ID | LRS layer | Value field |
|----|-----------|-------------|
| 1 | 121 Maintenance Cost Center | `MAINTENANCE_COST_CENTER` |
| 2 | 126 Construction History | `LAYER_YEAR` |
| 4 | 34 Median Type | `MEDIAN_TYPE` |
| 5 | 58 Median Width | `MEDIAN_WIDTH` |
| 9 | 29 Surface Type | `SURFACE_TYPE` |
| 10 | 97 Number of Lanes | `NUMBER_LANES` |

IDs 3, 6, 7, 8 are not mapped yet.

## XingFeatures (assets) layer map

| Legacy type | Live source | Position field |
|-------------|-------------|------------------|
| `CULV` | `Maintenance/Culverts_Data` layer 0 | `FROM_MEASURE` / `MILE_POST` |
| `INT` | `Maintenance/Interstate_Crossover` | `FROM_MEASURE` |
| `RRXNG` | LRS layer 124 Railroad Crossings | `MEASURE` |
| `BRDG` | LRS layer 110 Structure Control | `MEASURE` |
| `MILEMARKER` | LRS layer 98 Reference Posts | `MEASURE` |
| `COLN` | LRS layer 43 County Number (segment starts) | `FROM_MEASURE` |
| `STRM` | — | not mapped yet |

## Integration later

When ready to use live data in the app:

1. Add adapter calls behind `server.js` handlers (or a `USE_LIVE_API` flag).
2. Compare output to mocks for one route (`I 29 N`) before removing stubs.
3. ~~Map culvert / interchange asset services~~ — done in `xing-features.js` (STRM not mapped).

## Files

- `config.js` — URLs and layer IDs
- `rams-client.js` — ArcGIS `query` helper
- `route-names.js` — legacy ↔ RAMS route strings
- `iowa-mavric-adapter.js` — main adapter class
- `index.js` — exports
