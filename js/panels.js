function addPanels(panels) {
    var pansArray = [];
    for (var e = 0; e < panels; e++) {
        var pan = new Kinetic.Layer();
        pansArray.push(pan);
    }
    return pansArray;

}

function getPanelMiles(numPans, miles, feet, pixels, currPan, scale, scaleUnits) {
    var mileOrigin = (typeof mileStart !== 'undefined' && mileStart != null) ? parseFloat(mileStart) : 0;
    var panelWidthPx = 8064;
    var startPx = (currPan - 1) * panelWidthPx;
    var endPx = Math.min(currPan * panelWidthPx, Math.max(0, pixels - 16));
    var panel = { begMile: mileOrigin, endMile: mileOrigin + miles };

    if (typeof perPixel === 'undefined' || perPixel == null) {
        return panel;
    }

    if (scaleUnits === 'mi') {
        panel.begMile = parseFloat((mileOrigin + startPx * perPixel).toFixed(3));
        panel.endMile = parseFloat((mileOrigin + endPx * perPixel).toFixed(3));
    } else {
        panel.begMile = parseFloat((mileOrigin + (startPx * perPixel) / 5280).toFixed(3));
        panel.endMile = parseFloat((mileOrigin + (endPx * perPixel) / 5280).toFixed(3));
    }
    return panel;
}