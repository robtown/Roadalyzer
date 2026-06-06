var preserveScrubberOnRedraw = false;
var scrubberMaxX = 0;

/** Diagram scrubber X (px) → absolute LRS mile (matches LatLong M and feature REFPT). */
function diagramOffsetToMiles(x, perPix, units, curPan) {
    var mileOrigin = (typeof mileStart !== 'undefined' && mileStart != null) ? parseFloat(mileStart) : 0;
    var along = (x + ((curPan - 1) * 8064)) * perPix;
    if (units === 'mi') {
        return parseFloat((mileOrigin + along).toFixed(3));
    }
    return parseFloat((mileOrigin + along / 5280).toFixed(3));
}

function setGuideMileFromDiagram(x, perPix, units, curPan) {
    currentMile = diagramOffsetToMiles(x, perPix, units, curPan);
    $('#bar1').text(parseFloat(currentMile).toFixed(3));
    return currentMile;
}

/** Inverse of diagramOffsetToMiles — keeps guide mile fixed when scale changes. */
function milesToScrubberX(mile, perPix, units, curPan, maxX) {
    var origin = (typeof mileStart !== 'undefined' && mileStart != null) ? parseFloat(mileStart) : 0;
    var end = (typeof mileEnd !== 'undefined' && mileEnd != null) ? parseFloat(mileEnd) : origin;
    var m = parseFloat(mile);
    var limit = maxX != null ? maxX : scrubberMaxX;

    if (isNaN(m) || m <= origin) {
        return 0;
    }
    if (!isNaN(end) && m >= end) {
        return limit;
    }

    var offsetMiles = m - origin;
    var along;
    if (units === 'mi') {
        along = offsetMiles / perPix;
    } else {
        along = (offsetMiles * 5280) / perPix;
    }
    var x = Math.round(along - ((curPan || 1) - 1) * 8064);
    return Math.max(0, Math.min(limit, x));
}

function setScrubberX(bar, x) {
    if (bar && bar.setX) {
        bar.setX(x);
        bar.setY(0);
    }
}

function updateScrubberLinePositions(x) {
    var center = typeof SCRUBBER_LINE_CENTER !== 'undefined' ? SCRUBBER_LINE_CENTER : 12;
    if (db1Line && db1) {
        var x1 = x != null ? x : db1.getX();
        db1Line.setPoints([x1 + center, 0, x1 + center, db1.getHeight()]);
    }
    if (db2Line && db2) {
        var x2 = x != null ? x : db2.getX();
        db2Line.setPoints([x2 + center, 0, x2 + center, db2.getHeight()]);
    }
}

/** After scale/panel change: same mile on map, new diagram X, optional scroll. */
function repositionScrubberToMile(mile) {
    if (!db1 || !db2) {
        return;
    }
    var m = parseFloat(mile);
    if (isNaN(m)) {
        m = parseFloat(mileStart) || 0;
    }
    var pan = typeof tempPanel !== 'undefined' ? tempPanel : (typeof currPanel !== 'undefined' ? currPanel : 1);
    var x = milesToScrubberX(m, perPixel, scaleUnits, pan, scrubberMaxX);

    currentMile = m;
    $('#bar1').text(parseFloat(currentMile).toFixed(3));

    setScrubberX(db1, x);
    setScrubberX(db2, x);
    updateScrubberLinePositions(x);

    if (db1Layer) {
        db1Layer.draw();
    }
    if (db2Layer) {
        db2Layer.draw();
    }

    scrollDiagramToScrubber(x);

    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
}

function scrollDiagramToScrubber(x) {
    var div = document.getElementById('canvas1Div');
    if (!div) {
        return;
    }
    var viewW = div.clientWidth || 1024;
    var maxScroll = Math.max(0, div.scrollWidth - viewW);
    if (x <= 24) {
        div.scrollLeft = 0;
    } else if (x >= scrubberMaxX - 24) {
        div.scrollLeft = maxScroll;
    } else {
        div.scrollLeft = Math.max(0, Math.min(maxScroll, x - Math.round(viewW * 0.35)));
    }
}

function moveBox2(otherBar, x, perPix, units, curPan) {
    setScrubberX(otherBar, x);
    if (typeof db1 !== 'undefined' && db1) {
        setScrubberX(db1, x);
    }
    updateScrubberLinePositions(x);
    setGuideMileFromDiagram(x, perPix, units, curPan);
    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
    if (db1Layer) {
        db1Layer.draw();
    }
    if (db2Layer) {
        db2Layer.draw();
    }
}

function moveBox1(otherBar, x, perPix, units, curPan) {
    setScrubberX(otherBar, x);
    if (typeof db2 !== 'undefined' && db2) {
        setScrubberX(db2, x);
    }
    updateScrubberLinePositions(x);
    setGuideMileFromDiagram(x, perPix, units, curPan);
    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
    if (db1Layer) {
        db1Layer.draw();
    }
    if (db2Layer) {
        db2Layer.draw();
    }
}

function moveLocator(curMile) {
    if (!map || !routePoints || routePoints.length === 0) {
        return;
    }
    var m = parseFloat(curMile);
    if (isNaN(m)) {
        return;
    }

    var pt = routePoints[0];
    var lastM = parseFloat(routePoints[routePoints.length - 1].M);

    if (m <= parseFloat(routePoints[0].M)) {
        drawLocationPoint(pt.X, pt.Y);
        return;
    }
    if (m >= lastM) {
        pt = routePoints[routePoints.length - 1];
        drawLocationPoint(pt.X, pt.Y);
        return;
    }

    for (var i = 1; i < routePoints.length; i++) {
        var m0 = parseFloat(routePoints[i - 1].M);
        var m1 = parseFloat(routePoints[i].M);
        if (m >= m0 && m <= m1) {
            var t = m1 === m0 ? 0 : (m - m0) / (m1 - m0);
            var x0 = parseFloat(routePoints[i - 1].X);
            var y0 = parseFloat(routePoints[i - 1].Y);
            var x1 = parseFloat(routePoints[i].X);
            var y1 = parseFloat(routePoints[i].Y);
            drawLocationPoint(x0 + t * (x1 - x0), y0 + t * (y1 - y0));
            return;
        }
    }

    drawLocationPoint(pt.X, pt.Y);
}

function moveBox(bar1, bar2, thisBar, x, perPix, units, curPan) {
    if (thisBar !== 'both') {
        if (thisBar === 1) {
            moveBox2(bar2, x, perPix, units, curPan);
        } else {
            moveBox1(bar1, x, perPix, units, curPan);
        }
        return;
    }
    setScrubberX(bar1, x);
    setScrubberX(bar2, x);
    updateScrubberLinePositions(x);
    setGuideMileFromDiagram(x, perPix, units, curPan);
    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
    if (db1Layer) {
        db1Layer.draw();
    }
    if (db2Layer) {
        db2Layer.draw();
    }
}
