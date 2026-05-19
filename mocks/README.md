# Roadalyzer API mocks

Confirmed-response samples only. Shapes are documented in [`../API_CONTRACT.md`](../API_CONTRACT.md).

There are **no** provisional mocks for `MinMaxValues`, `LatLong`, or `ElementInfo`. Add those after you have real responses from an adapter or Iowa RAMS.

## Files

| Mock file | Legacy endpoint | Source in repo |
|-----------|-----------------|----------------|
| `Routes.json` | `GET /Routes` | Copy of `js/RouteList.json` (139 routes) |
| `XingFeatures_CULV_I-29-N_0_151.8.json` | `GET /XingFeatures/CULV/I 29 N/0/151.8` | Copy of `js/test.json` (7 culverts) |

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
| `GET .../ElementInfo/{id}/...` | Empty `[{ "DATA": [] }]` |

Other routes return empty arrays for crossing features, or generic `0`–`100` for MinMax.

Keep `mocks/` in sync if you update `js/RouteList.json` or `js/test.json` during development.
