# Roadalyzer API Contract

This document describes the JSON shapes expected by the original Roadalyzer HTML5 client (2012 Iowa DOT / IowaMavricService). It was reverse-engineered from this repository only—there are no archived live responses except the bundled samples noted below.

Use this when building a compatibility adapter over [Iowa DOT RAMS/LRS ArcGIS REST](https://gis.iowadot.gov/rams/rest/services/lrs/FeatureServer) or a modern replacement API.

## Evidence levels

| Label | Meaning |
|-------|---------|
| **Confirmed** | Matches a file in this repo (`mocks/` or `js/`) |
| **Inferred** | Required by client code; no sample JSON in repo |

## Global conventions

- **Transport:** `GET`, JSON body, consumed via jQuery `$.getJSON`.
- **Scope:** Iowa LRS routes (`I 29 N`, `US 6 E`, `IA 13 N`, …)—not nationwide federal geometry alone.
- **Route IDs:** Space between route type/number and direction (`N`, `E`, `S`, `W`).
- **URL paths:** Built by string concatenation in the client (often without `encodeURIComponent`). Adapters should accept encoded path segments.
- **Numeric fields:** May be JSON numbers or strings; the UI coerces with arithmetic / `parseFloat`.
- **Measures:** Miles along the route linear referencing system (LRS), unless the UI scale is set to feet (display only).

### Legacy base URLs (dead)

| Service | Base |
|---------|------|
| v2.1 (partial) | `http://ec2-23-20-37-199.compute-1.amazonaws.com/IowaMavricService_2.1/Service/` |
| v1 (.svc) | `http://ec2-23-20-37-199.compute-1.amazonaws.com/IowaMavricService/IowaMavricService.svc/` |

The client mixes both: `Routes`, `XingFeatures`, `ElementInfo` use v2.1; `MinMaxValues` and `LatLong` still point at v1.

### Consumers (source files)

| Endpoint | Primary JS |
|----------|------------|
| `Routes` | `js/startUp.js` |
| `MinMaxValues` | `js/startUp.js` |
| `LatLong` | `js/ESRImap.js`, `js/moveBar2.js` |
| `XingFeatures` | `js/getItems.js`, `js/addMapFeatures.js`, `js/drawCanvas.js` |
| `ElementInfo` | `js/getItems.js`, `js/addMapFeatures.js` |

---

## 1. `GET /Routes`

**Confirmed sample:** `mocks/Routes.json` (copy of `js/RouteList.json`, 139 routes)

### Response

Top-level JSON **array**:

```json
[
  { "ROUTE_NAME": "I 29 N" },
  { "ROUTE_NAME": "I 35 N" }
]
```

| Field | Required | Type | Usage |
|-------|----------|------|--------|
| `ROUTE_NAME` | Yes | string | Route dropdown value and label; filtered by prefix (`I `, `US`, `IA`) |

---

## 2. `GET /MinMaxValues/{routeName}`

**Inferred** — no sample in repo.

### Response

Top-level JSON **array** (client iterates all elements; last wins if multiple):

```json
[
  { "MIN": 0, "MAX": 151.8 }
]
```

| Field | Required | Type | Usage |
|-------|----------|------|--------|
| `MIN` | Yes | number-like | Default / displayed minimum mile |
| `MAX` | Yes | number-like | Default / displayed maximum mile |

**Example path:** `/MinMaxValues/I%2029%20N`

---

## 3. `GET /LatLong/{routeName}/{minMile}/{maxMile}`

**Inferred** — no sample in repo.

### Response

Top-level JSON **array** of measured points along the route:

```json
[
  { "X": -95.855, "Y": 40.765, "M": 0.0 },
  { "X": -95.854, "Y": 40.766, "M": 0.5 }
]
```

| Field | Required | Type | Usage |
|-------|----------|------|--------|
| `X` | Yes | number-like | Longitude (WGS84); map uses `geographicToWebMercator` |
| `Y` | Yes | number-like | Latitude |
| `M` | Yes | number-like | Mile measure along route |

### Client behavior

- Points stored in request order in `routePoints[]`.
- `moveLocator(curMile)` selects a point whose `M` brackets `curMile` (first point is fallback).
- Polyline drawn on the map from all `{X,Y}` pairs.
- **Recommendation:** return points sorted by increasing `M` with enough density for map display and scrubber sync.

**Example path:** `/LatLong/I%2029%20N/0/151.8`

---

## 4. `GET /XingFeatures/{type}/{routeName}/{mileStart}/{mileEnd}`

**Partially confirmed** — culvert sample only (`mocks/XingFeatures_CULV_I-29-N_0_151.8.json`, from `js/test.json`).

### Path parameters

| Segment | Values |
|---------|--------|
| `type` | `COLN`, `INT`, `RRXNG`, `BRDG`, `STRM`, `MILEMARKER`, `CULV` |
| `routeName` | e.g. `I 29 N` |
| `mileStart`, `mileEnd` | Numeric mile range (server should filter; client does not) |

**Example path:** `/XingFeatures/CULV/I%2029%20N/0/151.8`

### Response

Top-level JSON **array** of feature objects. Each object is copied field-for-field into the UI (`for (ea in val)`).

```json
[
  { "ID": "252415", "REFPT": "0.57", "MILEPOST": "0.57", "…": "…" }
]
```

---

### 4a. `CULV` (culverts) — Confirmed

**Rendered** in `drawCanvas.js` → `addCulverts()`.

#### Required for drawing

| Field | Usage |
|-------|--------|
| `ID` | Hover tooltip |
| `MILEPOST` | Horizontal position on straight-line diagram |
| `D_CULV_PLACEMENT_TY_ID` | Vertical band and rotation (`"1"`–`"5"`) |
| `CULV_LENGTH_FT` | Culvert symbol length |

#### Placement types

| `D_CULV_PLACEMENT_TY_ID` | Y position | Rotation |
|--------------------------|------------|----------|
| `"1"`, `"2"` | 181 | 0° |
| `"3"` | 86 | 0° |
| `"4"`, `"5"` | 115 | 0° for 4; **90°** for 5 |

#### Full field list (45 keys in sample)

`ID`, `REFPT`, `MILEPOST`, `ROUTE_NAME`, `FEATURE_NAME`, `ASSET_BASE_ID`, `CULV_LENGTH_FT`, `CULV_LENGTH_FLG`, `D_CULV_PLACEMENT_TY_ID`, `D_CULV_MAT_ID`, `D_CULV_MAT_ID_2`, `D_CULV_SHAPE_ID`, `D_BEAM_MAT_ID`, `D_ABUTMENT_MAT_ID`, `D_JOINT_SEP_LOC_ID`, `CULV_SIZE_VERT_INCH`, `CULV_SIZE_HORIZ_INCH`, `CULV_SIZE3`, `CROSS_ST_NM`, `CROSS_ST_NUM`, `NUM_BARRELS`, `STATION`, `SKEW_FLG`, `LOCATION_CMT`, `INV_CMT`, `INSP_CMT`, `D_JOINT_COND_ID`, `D_CHNL_COND_ID`, `D_BARL_COND_ID`, `D_ENDS_COND_ID`, `D_FLOW_COND_ID`, `D_JOINT_RMK_ID`, `D_CHNL_RMK_ID`, `D_BARL_RMK_ID`, `D_ENDS_RMK_ID`, `D_FLOW_RMK_ID`, `D_ORIG_DATA_SOURCE_ID`, `D_GARAGE_ID`, `D_REFER_TO_ID`, `PROJECT_ID`, `CREATE_DT`, `MODIFY_DT`, `MODIFIED_BY`, `RETIRE_DT`, `INSP_RETIRE_DT`

`REFPT` and `MILEPOST` match in the sample; only **`MILEPOST`** is used for layout.

---

### 4b. `INT` (interchanges) — Inferred

**Rendered:** yes.

| Field | Required | Usage |
|-------|----------|--------|
| `REFPT` | Yes | Horizontal position |
| `FEATURE_NAME` | Yes | Tooltip text |
| `ID` | No | Loaded but tooltip uses `FEATURE_NAME` |

---

### 4c. `MILEMARKER` (signs) — Inferred

**Rendered:** yes.

| Field | Required | Usage |
|-------|----------|--------|
| `REFPT` | Yes | Horizontal position |
| `ID` | Yes | Tooltip text |

---

### 4d. `COLN`, `RRXNG`, `BRDG`, `STRM` — Inferred

**Fetched** by `getItems.js` but **not drawn** in current `drawCanvas.js`. Adapter should still return the same array-of-objects pattern. Minimum useful shape: `ID` plus `REFPT` or `MILEPOST`.

**Known client bug:** `getCountyLines()` pushes undefined (`culvert` instead of `cl`)—county lines never populate even with valid API data.

---

## 5. `GET /ElementInfo/{elementId}/{routeName}`

**Inferred** — no sample in repo. Client calls `elementId` **1 through 10** sequentially for the selected route.

### Response

Top-level JSON **array** with at least one wrapper object:

```json
[
  {
    "DATA": [
      {
        "REFPT": 0.0,
        "ENDREFPT": 12.5,
        "ELEM_VALUE": 552000
      },
      {
        "REFPT": 12.5,
        "ENDREFPT": 45.0,
        "ELEM_VALUE": 553000
      }
    ]
  }
]
```

Only **`data[0].DATA`** is read.

### `DATA[]` row semantics

The client collapses adjacent rows with the same `ELEM_VALUE`:

1. When `ELEM_VALUE` changes, start a new segment (copy all properties from that row).
2. Set the **previous** segment’s `ENDREFPT` from the prior row’s `ENDREFPT`.
3. Always update `prevEnd = val.ENDREFPT`.

Raw `DATA` should be an **event chain** along the route; the UI merges constant-value runs into bars.

| Field | Required | Usage |
|-------|----------|--------|
| `REFPT` | Yes | Segment start (miles) |
| `ENDREFPT` | Yes | Segment end (miles) |
| `ELEM_VALUE` | Yes | Attribute value and bar color input |

### Element ID mapping

| ID | Variable | Drawn? | UI label | `ELEM_VALUE` notes |
|----|----------|--------|----------|------------------|
| 1 | `costCenter` | Yes | Cost per Mile | Numeric codes ~551000–556000+ |
| 2 | `constYear` | Yes | Construction Year | Year ~1920–2030 |
| 3 | `array3` | No | — | Unknown |
| 4 | `medianType` | Yes | Median Type | Codes 0–5 |
| 5 | `medianWidth` | Yes | Median Width (ft) | Feet |
| 6 | `array6` | No | — | Unknown |
| 7 | `array7` | No | — | Unknown |
| 8 | `suffRate` | Yes | Suffiency Rating | 0–100 |
| 9 | `surfMat` | Yes | Surface Material | Codes 1–52 |
| 10 | `numLanes` | Yes | Number of Lanes | 0–9 |

**Example path:** `/ElementInfo/10/I%2029%20N`

---

## What the UI uses today

| Data | Used on canvas / map |
|------|----------------------|
| `Routes`, `MinMaxValues` | Setup only |
| `XingFeatures` → `INT`, `CULV`, `MILEMARKER` | Top straight-line diagram |
| `XingFeatures` → `COLN`, `RRXNG`, `BRDG`, `STRM` | Fetched only |
| `ElementInfo` → 1, 2, 4, 5, 8, 9, 10 | Bottom attribute bars |
| `ElementInfo` → 3, 6, 7 | Loaded only |
| `LatLong` | Map polyline + mile scrubber |

---

## Bundled samples (`mocks/`)

| File | Endpoint | Status |
|------|----------|--------|
| `mocks/Routes.json` | `GET /Routes` | Confirmed |
| `mocks/XingFeatures_CULV_I-29-N_0_151.8.json` | `GET /XingFeatures/CULV/I 29 N/0/151.8` | Confirmed |

No provisional mocks are checked in for `MinMaxValues`, `LatLong`, or `ElementInfo`. Add those only after capturing real adapter or RAMS responses.

Original copies also remain at `js/RouteList.json` and `js/test.json`.

### Run locally

```bash
npm start
# http://localhost:3000
```

See `server.js`, `js/api-config.js`, and `mocks/README.md`.

---

## Suggested adapter implementation order

1. `Routes` — return route list with exact `ROUTE_NAME` strings.
2. `MinMaxValues/{route}` — mile extent per route.
3. `XingFeatures/CULV/...` — match confirmed culvert shape; visual test on `I 29 N`.
4. `XingFeatures/INT` and `MILEMARKER` — `REFPT` plus display fields.
5. `ElementInfo/{1–10}/{route}` — bottom panel bars.
6. `LatLong/{route}/{min}/{max}` — map and scrubber (hardest).
7. Remaining `XingFeatures` types and ElementInfo IDs 3, 6, 7.

---

## Replacement data source (not part of this contract)

Iowa DOT RAMS LRS FeatureServer:  
`https://gis.iowadot.gov/rams/rest/services/lrs/FeatureServer`

Layer IDs and field names on the server will **not** match this contract directly—the adapter must translate ArcGIS attributes into the shapes above.
