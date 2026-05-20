# Roadalyzer API mocks

Confirmed-response samples only. Shapes are documented in [`../API_CONTRACT.md`](../API_CONTRACT.md).

`MinMaxValues` and `LatLong` are generated in `server.js` (dev stubs). **`ElementInfo`** for **I 29 N** is in `ElementInfo_I-29-N.json`; other routes get generic three-segment demo data.

## Files

| Mock file | Legacy endpoint | Source in repo |
|-----------|-----------------|----------------|
| `Routes.json` | `GET /Routes` | Copy of `js/RouteList.json` (139 routes) |
| `XingFeatures_CULV_I-29-N_0_151.8.json` | `GET /XingFeatures/CULV/I 29 N/0/151.8` | Copy of `js/test.json` (7 culverts) |
| `ElementInfo_I-29-N.json` | `GET /ElementInfo/{1–10}/I 29 N` | Dev sample linear attributes (canvas2 bars) |

## Local dev server

From the project root:

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000). The app loads `js/api-config.js`, which uses same-origin API paths on localhost.

| Request | Response |
|---------|----------|
| `GET /IowaMavricService_2.1/Service/Routes` | `mocks/Routes.json` |
| `GET /IowaMavricService_2.1/Service/XingFeatures/CULV/I%2029%20N/...` | `mocks/XingFeatures_CULV_I-29-N_0_151.8.json` |
| `GET .../MinMaxValues/I%2029%20N` | Dev stub `0`–`151.8` (see `server.js`) |
| `GET .../LatLong/I%2029%20N/...` | Dev stub polyline (see `server.js`) |
| `GET .../ElementInfo/{id}/I%2029%20N` | `mocks/ElementInfo_I-29-N.json` (ids 1,2,4,5,8,9,10 drawn) |
| `GET .../ElementInfo/{id}/other routes` | Generic 3-segment demo in `server.js` |

Other routes return empty arrays for crossing features, or generic `0`–`100` for MinMax.

Keep `mocks/` in sync if you update `js/RouteList.json` or `js/test.json` during development.
