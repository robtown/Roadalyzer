/** Diagram scrubber X (px) → mile along route (always miles; matches LatLong M). */
function diagramOffsetToMiles(x, perPix, units, curPan) {
    var along = (x + ((curPan - 1) * 8064)) * perPix;
    if (units === 'mi') {
        return parseFloat(along.toFixed(2));
    }
    return parseFloat((along / 5280).toFixed(2));
}

function setGuideMileFromDiagram(x, perPix, units, curPan) {
    currentMile = diagramOffsetToMiles(x, perPix, units, curPan);
    $('#bar1').text(currentMile);
    return currentMile;
}

function setScrubberX(layer, x) {
    layer.setPosition(x, 0);
}

function moveBox2(stage2, x, perPix, units, curPan) {
    var context = stage2;
    setScrubberX(context, x);
    setGuideMileFromDiagram(x, perPix, units, curPan);
    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
    context.draw();
}
function moveBox1(stage1, x, perPix, units, curPan) {
    var context = stage1;
    setScrubberX(context, x);
    setGuideMileFromDiagram(x, perPix, units, curPan);
    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
    context.draw();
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

function moveBox(dbLayer1, dbLayer2, thisBar, x, perPix, units, curPan) {
    var context,context2;
    if (thisBar == 1) {
      context = dbLayer2;
    } else if (thisBar == 2) {
        context = dbLayer1;
    } else {
        context = dbLayer1;
        context2 = dbLayer2;
    }
    if (thisBar != "both") {
        setScrubberX(context, x);
        context.draw();
    } else {
        setScrubberX(context, x);
        setScrubberX(context2, x);
        context.draw();
        context2.draw();
    }
    
    setGuideMileFromDiagram(x, perPix, units, curPan);
    if (routePoints.length > 0) {
        moveLocator(currentMile);
    }
}
//$(function () {
//    var oldHUDpos = HUDtest.attrs.x;
//    var position1 = $("#container").offset();
//    $("#testText").text("Blue Box location: " + HUDtest.attrs.x);
//    $("#testText2").text("Container DIV: " + position1.left);

//    $('#wrapper').scroll(function () {
//        var position = $("#container").offset();
//        var HUDpos = Math.abs(position1.left - position.left) + oldHUDpos;
//        HUDtest.setX(HUDpos);
//        stage.draw();
//        $("#testText").text("Blue Box location: " + HUDtest.attrs.x);
//        $("#testText2").text("Container DIV: " + position.left);
//        writeMessage(messageLayer, "Blue Box location: " + HUDtest.attrs.x, HUDpos + 50)
//    });
//})