/** Scale options from coarsest (max zoom-out) to finest, matching index.html order. */
var SCALE_OPTIONS = [
    '100 ft',
    '250 ft',
    '500 ft',
    '1000 ft',
    '2000 ft',
    '1 mi',
    '2 mi',
    '5 mi',
    '10 mi',
];

function figureScaleFeet(val) {
    switch (val) {
        case '100 ft':
            return 100;
        case '250 ft':
            return 250;
        case '500 ft':
            return 500;
        case '1000 ft':
            return 1000;
        case '2000 ft':
            return 2000;
        case '1 mi':
            return 5280;
        case '2 mi':
            return 10560;
        case '5 mi':
            return 26400;
        case '10 mi':
            return 52800;
        default:
            return 100;
    }
}

function figureScaleUnits(val) {
    switch (val) {
        case '1 mi':
        case '2 mi':
        case '5 mi':
        case '10 mi':
            return 'mi';
        default:
            return 'ft';
    }
}

/** Pixels used for the road strip at a given scale (matches drawCanvas). */
function diagramPixelsForScale(mileStart, mileEnd, scaleFeet) {
    var totalMiles = parseFloat(mileEnd) - parseFloat(mileStart);
    if (isNaN(totalMiles) || totalMiles <= 0 || !scaleFeet) {
        return 0;
    }
    var totalFeet = totalMiles * 5280;
    return (totalFeet / scaleFeet) * 72 + 16;
}

/** Width the diagram should fill (single-panel view). */
function getDiagramViewportWidth() {
    var w = 1024;
    if (typeof $ !== 'undefined') {
        var div = $('#canvas1Div');
        if (div.length && div.width() > 0) {
            w = div.width();
        } else if ($('#container').length && $('#container').width() > 0) {
            w = $('#container').width();
        } else if (typeof window !== 'undefined' && window.innerWidth > 1024) {
            w = window.innerWidth - 20;
        }
    }
    return Math.max(1024, w);
}

/**
 * Coarsest scale option (largest 1"= value) that still spans at least the viewport.
 * Finer scales are always allowed.
 */
function coarsestScaleForExtent(mileStart, mileEnd) {
    var targetWidth = getDiagramViewportWidth();
    var fallback = SCALE_OPTIONS[0];

    for (var i = SCALE_OPTIONS.length - 1; i >= 0; i--) {
        var opt = SCALE_OPTIONS[i];
        var pixels = diagramPixelsForScale(mileStart, mileEnd, figureScaleFeet(opt));
        if (pixels >= targetWidth) {
            return opt;
        }
        fallback = opt;
    }
    return fallback;
}

/**
 * Never zoom out past the mile extent filling the diagram width.
 */
function clampScaleFactor(scaleFactor, mileStart, mileEnd) {
    if (!scaleFactor || scaleFactor === '') {
        return SCALE_OPTIONS[0];
    }
    var limit = coarsestScaleForExtent(mileStart, mileEnd);
    var reqIdx = SCALE_OPTIONS.indexOf(scaleFactor);
    var limIdx = SCALE_OPTIONS.indexOf(limit);
    if (reqIdx === -1) {
        return limit;
    }
    if (reqIdx > limIdx) {
        return limit;
    }
    return scaleFactor;
}

function syncScaleSelects(scaleFactor) {
    if (typeof $ === 'undefined') {
        return;
    }
    $('#changeScale').val(scaleFactor);
    $('#scaleSelect').val(scaleFactor);
}

function scaleCanvases(scalefactor) {
}
