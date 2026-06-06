var StuffUrl = ROADALYZER_API.xingFeatures;
var StatsUrl = ROADALYZER_API.elementInfo;
jQuery.support.cors = true;



//Arrays for top panel items:
var county_lines = [];
var culverts = [];
var interchanges = [];
var rrCrossings = [];
var bridges = [];
var streams = [];
var signs = [];

// End arrays for top panel items.

//Arrays for bottom panel items:
var costCenter = [];
var constYear = [];
var array3 = [];
var medianType = [];
var medianWidth = [];
var array6 = [];
var array7 = [];
var suffRate = [];
var surfMat = [];
var numLanes = [];
//End arrays for bottom panel items.

/** Loaded from mocks/ElementInfo_I-29-N.json if API returns empty (e.g. old server). */
var elementInfoFallback = null;

function loadElementInfoFallbackSync() {
    if (elementInfoFallback) {
        return elementInfoFallback;
    }
    $.ajax({
        url: 'mocks/ElementInfo_I-29-N.json',
        dataType: 'json',
        async: false,
        success: function (data) {
            elementInfoFallback = data;
        },
    });
    return elementInfoFallback;
}

/**
 * Turn ElementInfo DATA into contiguous mile segments (one bar per constant ELEM_VALUE run).
 */
function parseElementInfoSegments(data) {
    if (!data || !data[0] || !data[0].DATA || !data[0].DATA.length) {
        return [];
    }
    var rows = data[0].DATA;
    var segments = [];
    var prevVal = null;
    var prevEnd = null;

    for (var i = 0; i < rows.length; i++) {
        var val = rows[i];
        if (val.ELEM_VALUE != null && val.ELEM_VALUE === prevVal) {
            prevEnd = val.ENDREFPT;
            if (segments.length > 0) {
                segments[segments.length - 1].ENDREFPT = prevEnd;
            }
            continue;
        }
        var sn = {};
        for (var ea in val) {
            if (val.hasOwnProperty(ea)) {
                sn[ea] = val[ea];
            }
        }
        if (segments.length > 0 && prevEnd != null) {
            segments[segments.length - 1].ENDREFPT = prevEnd;
        }
        if (sn.ENDREFPT == null && prevEnd != null) {
            sn.ENDREFPT = prevEnd;
        }
        segments.push(sn);
        prevVal = sn.ELEM_VALUE;
        prevEnd = val.ENDREFPT;
    }

    if (segments.length > 0 && prevEnd != null) {
        segments[segments.length - 1].ENDREFPT = prevEnd;
    }

    return segments;
}

function elementInfoPayload(elementId, route, apiData) {
    if (apiData && apiData[0] && apiData[0].DATA && apiData[0].DATA.length) {
        return apiData;
    }
    if (route === 'I 29 N') {
        var fallback = loadElementInfoFallbackSync();
        if (fallback && fallback[String(elementId)] && fallback[String(elementId)].DATA) {
            if (!window.__elementInfoFallbackWarned) {
                window.__elementInfoFallbackWarned = true;
                console.warn(
                    'Roadalyzer: ElementInfo API returned no data; using mocks/ElementInfo_I-29-N.json. ' +
                    'Restart "npm start" to serve ElementInfo from server.js.'
                );
            }
            return [{ DATA: fallback[String(elementId)].DATA }];
        }
    }
    return apiData || [{ DATA: [] }];
}

//Get items for top panel.

function getItems(routeName, mileStart, mileEnd, countyLine, interChange, rrXing, bridge, stream, sign, culv) {
    getRoadStats(routeName, mileStart, mileEnd);
    if (culv != null) {
        culverts = getCulverts(routeName, mileStart, mileEnd,culv);
    }
    if (countyLine != null) {
        county_lines = getCountyLines(routeName, mileStart, mileEnd, countyLine);
    }
    if (interChange != null) {
        interchanges = getXchanges(routeName, mileStart, mileEnd, interChange);
    }
    if (rrXing != null) {
        rrCrossings = getrrXings(routeName, mileStart, mileEnd, rrXing);
    }
    if (bridge != null) {
        bridges = getBridges(routeName, mileStart, mileEnd, bridge);
    }
    if (stream != null) {
        streams = getStreams(routeName, mileStart, mileEnd, stream);
    }
    if (sign != null) {
        signs = getSigns(routeName, mileStart, mileEnd, sign);
    }
    
    
}

function getCulverts(routeName, mileStart, mileEnd, culv) {
    var getUrl = StuffUrl + culv + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
    var culvertArray = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {
        var items = [];
        //alert("new");
        $.each(data, function (key, val) {
            var culvert = new Object();
            for (ea in val) {
                culvert[ea] = val[ea];
            }
            culvertArray.push(culvert);
        });

    });
    $.ajaxSetup({ "async": true });
    return culvertArray;

}

function getCountyLines(routeName, mileStart, mileEnd, countyLines) {
    var getUrl = StuffUrl + countyLines + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
    var cntyLines = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {

        $.each(data, function (key, val) {
            var cl = new Object();
            for (ea in val) {
                cl[ea] = val[ea];
            }
            cntyLines.push(cl);
        });

    });
    $.ajaxSetup({ "async": true });
    return cntyLines;

}
function getXchanges(routeName, mileStart, mileEnd, interChange) {
    var getUrl = StuffUrl + interChange + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
    var intXchgArray = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {
          //alert("new");
        $.each(data, function (key, val) {
            var xChg = new Object();
            for (ea in val) {
                xChg[ea] = val[ea];
            }
            intXchgArray.push(xChg);
        });

    });
    $.ajaxSetup({ "async": true });
    return intXchgArray;

}
function getrrXings(routeName, mileStart, mileEnd, rr) {
    var getUrl = StuffUrl + rr + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
   var rrX_Array = []
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {
        //alert("new");
        $.each(data, function (key, val) {
            var rrX = new Object();
            for (ea in val) {
                rrX[ea] = val[ea];
            }
            rrX_Array.push(rrX);
        });

    });
    $.ajaxSetup({ "async": true });
    return rrX_Array;

}
function getBridges(routeName, mileStart, mileEnd, br) {
    var getUrl = StuffUrl + br + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
    var brdgsArray = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {
        //alert("new");
        $.each(data, function (key, val) {
            var brdg = new Object();
            for (ea in val) {
                brdg[ea] = val[ea];
            }
            brdgsArray.push(brdg);
        });

    });
    $.ajaxSetup({ "async": true });
    return brdgsArray;
}
function getStreams(routeName, mileStart, mileEnd, str) {
    var getUrl = StuffUrl + str + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
    var strmsArray = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {
        //alert("new");
        $.each(data, function (key, val) {
            var strm = new Object();
            for (ea in val) {
                strm[ea] = val[ea];
            }
           strmsArray.push(strm);
        });

    });
    $.ajaxSetup({ "async": true });
    return strmsArray;
}
function getSigns(routeName, mileStart, mileEnd, sgn) {
    var getUrl = StuffUrl + sgn + "/" + encodeURIComponent(routeName) + "/" + mileStart + "/" + mileEnd;
    var signsArray = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(getUrl, function (data) {
        //alert("new");
        $.each(data, function (key, val) {
            var sn = new Object();
            for (ea in val) {
                sn[ea] = val[ea];
            }
            signsArray.push(sn);
        });

    });
    $.ajaxSetup({ "async": true });
    return signsArray;

}
// End get items for top Panel

// Get items for bottom panel.
function getRoadStats(routename, mileStart, mileEnd) {
    var route = routename || routeName;
    var mileQuery = '';
    if (mileStart != null && mileEnd != null && !isNaN(mileStart) && !isNaN(mileEnd)) {
        mileQuery = '?mileStart=' + encodeURIComponent(mileStart) +
            '&mileEnd=' + encodeURIComponent(mileEnd);
    }
    for (var s = 1; s < 11; s++) {
        var getUrl = StatsUrl + s + "/" + encodeURIComponent(route) + mileQuery;
        var thisArray = [];
        
        $.ajaxSetup({ "async": false });
        $.getJSON(getUrl, function (data) {
            data = elementInfoPayload(s, route, data);
            thisArray = parseElementInfoSegments(data);
        });
        $.ajaxSetup({ "async": true });
       
        switch (s) {
            case 1:
                costCenter = thisArray;
                break;
            case 2:
                constYear = thisArray;
                break;
            case 3:
                array3 = thisArray;
                break;
            case 4:
                medianType = thisArray;
                break;
            case 5:
                medianWidth = thisArray;
                break;
            case 6:
                array6 = thisArray;
                break;
            case 7:
               array7 = thisArray;
               break;
            case 8:
                suffRate = thisArray;
                break;
            case 9:
                surfMat = thisArray;
                break;
            case 10:
                numLanes = thisArray;
                break;
        }

    }


}

//End get items for bottom panel.