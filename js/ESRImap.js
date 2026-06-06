var mapInit = false;
var routePoints = [];
var mapRouteKey = '';
var pendingRouteDraw = null;

dojo.require("esri.map");
dojo.require("esri.layers.agstiled");
dojo.require("esri.toolbars.draw");

function getPoints(routeName, min, max, curMile) {
    var getPointsUrl = ROADALYZER_API.latLong + encodeURIComponent(routeName) + '/' + min + '/' + max;
    routePoints = [];
    var mile = parseFloat(curMile);

    $.getJSON(getPointsUrl, function (data) {
        if (!data || !data.length) {
            return;
        }
        $.each(data, function (key, val) {
            var point = {};
            for (var ea in val) {
                if (val.hasOwnProperty(ea)) {
                    point[ea] = val[ea];
                }
            }
            routePoints.push(point);
        });
        drawRoute(routePoints);
        moveLocator(isNaN(mile) ? routePoints[0].M : mile);
    });
}

function whenMapReady(fn) {
    if (!map) {
        return;
    }
    if (map.loaded) {
        fn();
    } else {
        var handle = dojo.connect(map, 'onLoad', function () {
            dojo.disconnect(handle);
            fn();
        });
    }
}

function refreshMapView(mile) {
    whenMapReady(function () {
        if (map) {
            map.resize();
            map.reposition();
        }
        if (routePoints.length > 0) {
            drawRouteNow(routePoints);
            moveLocator(mile != null ? mile : currentMile);
        }
    });
}

function routePointsToMercatorPath(jsonPoints) {
    var arr = [];
    var wgs84 = new esri.SpatialReference({ wkid: 4326 });
    for (var i = 0; i < jsonPoints.length; i++) {
        var x = parseFloat(jsonPoints[i].X);
        var y = parseFloat(jsonPoints[i].Y);
        if (!isNaN(x) && !isNaN(y)) {
            arr.push(esri.geometry.geographicToWebMercator(new esri.geometry.Point(x, y, wgs84)));
        }
    }
    return arr;
}

function drawLocationPoint(X, Y) {
    if (!map) {
        return;
    }
    var convertGeom = esri.geometry.geographicToWebMercator(
        new esri.geometry.Point(X, Y, new esri.SpatialReference({ wkid: 4326 }))
    );

    var sym = new esri.symbol.PictureMarkerSymbol('images/SandC.png', 25, 25);
    var locatorGraphic = new esri.Graphic(convertGeom, sym);
    locatorGraphic.id = 'locatorGraphic';

    dojo.forEach(map.graphics.graphics, function (g) {
        if (g && g.id === 'locatorGraphic') {
            map.graphics.remove(g);
        }
    });

    map.graphics.add(locatorGraphic);

    if (map.extent && !map.extent.contains(convertGeom)) {
        map.centerAt(convertGeom);
    }
}

var map, tb;

function init() {
    if (mapInit === false) {
        map = new esri.Map('map', { slider: true, nav: false });
        dojo.connect(map, 'onLoad', function () {
            initToolbar(map);
            if (pendingRouteDraw) {
                drawRouteNow(pendingRouteDraw);
                pendingRouteDraw = null;
            }
        });
        map.addLayer(new esri.layers.ArcGISTiledMapServiceLayer(
            'http://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer'
        ));
        mapInit = true;
    }
}

/** route points are Web Mercator (from geographicToWebMercator). */
function setMapExtents(route) {
    if (!map || !route || !route.length) {
        return;
    }

    var minX = maxX = route[0].x;
    var minY = maxY = route[0].y;

    for (var i = 1; i < route.length; i++) {
        if (route[i].x < minX) {
            minX = route[i].x;
        }
        if (route[i].x > maxX) {
            maxX = route[i].x;
        }
        if (route[i].y < minY) {
            minY = route[i].y;
        }
        if (route[i].y > maxY) {
            maxY = route[i].y;
        }
    }

    var width = maxX - minX;
    var height = maxY - minY;
    var padX = Math.max(width * 0.08, 400);
    var padY = Math.max(height * 0.08, 400);

    map.setExtent(new esri.geometry.Extent({
        xmin: minX - padX,
        ymin: minY - padY,
        xmax: maxX + padX,
        ymax: maxY + padY,
        spatialReference: map.spatialReference
    }), true);
}

function initToolbar(mapInstance) {
    tb = new esri.toolbars.Draw(mapInstance);
    dojo.connect(tb, 'onDrawEnd', addGraphic);
}

function zoomToLocation(X, Y) {
    var pt = esri.geometry.geographicToWebMercator(new esri.geometry.Point(X, Y));
    map.centerAndZoom(pt, 12);
}

function drawRoute(jsonPoints) {
    if (!map || !jsonPoints || !jsonPoints.length) {
        return;
    }
    if (!map.loaded) {
        pendingRouteDraw = jsonPoints;
        return;
    }
    drawRouteNow(jsonPoints);
}

function drawRouteNow(jsonPoints) {
    if (!map || !jsonPoints || !jsonPoints.length) {
        return;
    }

    var arr = routePointsToMercatorPath(jsonPoints);
    if (!arr.length) {
        return;
    }

    map.graphics.clear();
    setMapExtents(arr);

    var polyline = new esri.geometry.Polyline(map.spatialReference);
    polyline.addPath(arr);
    var polylineSymbol = new esri.symbol.SimpleLineSymbol(
        esri.symbol.SimpleLineSymbol.STYLE_SOLID,
        new dojo.Color([0, 0, 205]),
        4
    );
    map.graphics.add(new esri.Graphic(polyline, polylineSymbol));
}

function drawPoint(location) {
    var baseGeom = new esri.geometry.Point(location.X, location.Y, map.spatialReference);
    var convertGeom = esri.geometry.geographicToWebMercator(baseGeom);
    var sym = new esri.symbol.SimpleMarkerSymbol().setColor(new dojo.Color([0, 0, 205]));
    map.graphics.add(new esri.Graphic(convertGeom, sym));
}

function addGraphic(geometry) {
    var symbol = dojo.byId('symbol') ? dojo.byId('symbol').value : null;
    if (symbol) {
        symbol = eval(symbol);
    } else {
        var type = geometry.type;
        if (type === 'point' || type === 'multipoint') {
            symbol = tb.markerSymbol;
        } else if (type === 'line' || type === 'polyline') {
            symbol = tb.lineSymbol;
        } else {
            symbol = tb.fillSymbol;
        }
    }
    map.graphics.add(new esri.Graphic(geometry, symbol));
}

function closeMap() {
    $('#grayCover').hide();
    $('#startModal').hide();
    $('#mapModal').hide();
}
