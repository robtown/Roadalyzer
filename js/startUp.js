var url = ROADALYZER_API.routes;
var url2 = "js/RouteList.json";
jQuery.support.cors = true;
var roadImg = new Image();
roadImg.src = "images/roadTex2.png";
var can1BG= new Image();
can1BG.src = "images/canvas1BG3b.png";

/** Kinetic v4 pattern fill when image is ready; solid color otherwise (modern Chrome). */
function kineticPatternFill(img, fallbackColor) {
    if (img && img.complete && img.naturalWidth > 0) {
        return { image: img, offset: { x: 0, y: 0 } };
    }
    return fallbackColor || '#666';
}

var routes = [];
var currentMile = 0;
var minMiles, maxMiles, routeName, scaleFactor, mileStart, mileEnd, countyLine, interChange, rrXing, bridge, stream, signs, culv;
    var redraw = 0;
    var stages = null;
    var currPanel = 1;
    var offsets;
$(document).ready(function () {
    if (window.innerWidth > 1024) {
        $('#container').width(window.innerWidth - 20);
        $('#grayCover').width($('#container').width());
        $('#grayCover').height($('#container').height());
    } else {
        $('#container').width(1024);
        $('#grayCover').width(1024);
        $('#grayCover').height($('#container').height());
    }
    $('.header').css("width", $('#container').width());
    $(function () {
        $(window).resize(function () {
            if (window.innerWidth > 1024) {
                $('#container').width(window.innerWidth - 20);
                $('#canvas1').width($('#container').width());
                $('#canvas2').width($('#container').width());
                $('#grayCover').width($('#container').width());
                $('#grayCover').height($('#container').height());
                $('.header').css("width", $('#container').width());
            } else {
                $('#container').width(1024);
                $('#grayCover').width(1024);
                $('#grayCover').height($('#container').height());
                $('.header').css("width", $('#container').width());
            }
        });
    });
    
    getRoutes();
    showApiModeBanner();
    $('#startForm').submit(function () {
         routeName= $('#routesSelect').val();
         scaleFactor = $('#scaleSelect').val();
         $('#changeScale').val(scaleFactor);
        //alert(scaleFactor);
        
        countyLine = null;
        interChange = null;
        rrXing = null;
        bridge = null;
        stream = null;
        signs = null;
        culv = null;
        
        if ($('input:radio[name=featFilter1]:checked').val()) {
            //alert("all is checked");
            countyLine = "COLN";
            interChange = "INT";
            rrXing = "RRXNG";
            bridge = "BRDG";
            stream = "STRM";
            signs = "MILEMARKER";
            culv = "CULV";
        } else {
            if ($('input:radio[name=featFilter2]:checked').val()) {
              countyLine = $('input:radio[name=featFilter2]').val();
            }
            if ($('input:radio[name=featFilter3]:checked').val()) {
                interChange = $('input:radio[name=featFilter3]').val();
            }
            if ($('input:radio[name=featFilter4]:checked').val()) {
                rrXing = $('input:radio[name=featFilter4]').val();
            }
            if ($('input:radio[name=featFilter5]:checked').val()) {
                bridge = $('input:radio[name=featFilter5]').val();
            }
            if ($('input:radio[name=featFilter6]:checked').val()) {
                stream = $('input:radio[name=featFilter6]').val();
            }
            if ($('input:radio[name=featFilter7]:checked').val()) {
                signs = $('input:radio[name=featFilter7]').val();
            }
            if ($('input:radio[name=featFilter8]:checked').val()) {
                culv = $('input:radio[name=featFilter8]').val();
            }
        }
        if (routeName == "Select a Route") {
            alert("You haven't selected a route");
            return false;
        }
        if (minMiles == null || maxMiles == null) {
            getMinMax();
        }
        var startVal = $.trim($('#mileStart').val());
        var endVal = $.trim($('#mileEnd').val());
        if (startVal === '' || startVal == null) {
            mileStart = minMiles;
        } else {
            mileStart = parseFloat(startVal);
        }
        if (endVal === '' || endVal == null) {
            mileEnd = maxMiles;
        } else {
            mileEnd = parseFloat(endVal);
        }
        if (isNaN(mileStart) || isNaN(mileEnd)) {
            alert('Enter valid start and end miles, or select a route to load defaults.');
            return false;
        }
        if (mileEnd <= mileStart) {
            alert('End mile must be greater than start mile.');
            return false;
        }

        currentMile = mileStart;
        $('#bar1').text(parseFloat(currentMile).toFixed(3));

        $('#grayCover').hide();
        $('#canvas1').show();
        $('#canvas2').show();
        $('.header').show();
        $('.slide-out-div').show();
        $('#jqeasytrigger').show();

        redraw = 0;
        stages = null;
        try {
            stages = drawCanvas(routeName, mileStart, mileEnd, scaleFactor, countyLine, interChange, rrXing, bridge, stream, signs, culv, redraw, stages, 1);
        } catch (err) {
            console.error('drawCanvas failed:', err);
            alert('Could not draw the diagram. Check the browser console for details.');
            $('#grayCover').show();
            return false;
        }
        //offsets = stages[1]._getContainerPosition();
        
        return false;
    });
    $('#startModal').draggable();
    //$('#mapModal').draggable();
    $("input[name='featFilter1']").attr("checked", "checked");
    $("input[name='rtFilter']").bind("click", radioClicks);
    $('.INPfeatOthers').bind("click", featClickOthers);
    $('.INPfeatAll').bind("click", featClickAll);
    $('#linkMap').hover(function() {
        $('#routeHeader').attr("src","images/routeSelHeaderON.png");
    }, function () {
        $('#routeHeader').attr("src", "images/routeSelHeaderOFF.png");
    });
    $('#linkMap').click(function () {
        $('#grayCover').hide();
        $('#canvas1').toggle();
        $('#canvas2').toggle();
    });
    $('#mapView').click(function () {
        $('.handle').click();
        $('#startModal').hide();
        $('#mapModal').show();
        if (mapInit === false) {
            init();
        }
        var key = routeName + '|' + mileStart + '|' + mileEnd;
        if (key !== mapRouteKey) {
            mapRouteKey = key;
            getPoints(routeName, mileStart, mileEnd, currentMile);
        } else if (routePoints.length > 0) {
            refreshMapView(currentMile);
        }
        setTimeout(function () {
            if (map) {
                map.resize();
                map.reposition();
            }
        }, 0);
    });
    
   
    $('#changeScale').change(changeScale//function () {
         //redraw = -1;
         //scaleFactor = $('#changeScale').val();
        //stages = drawCanvas(routeName, mileStart, mileEnd, scaleFactor, countyLine, interChange, rrXing, bridge, stream, signs, culv,redraw,stages);
         //alert('Handler for .change() called.');
    //});
    );
    $(function () {
        $('.slide-out-div').tabSlideOut({
            tabHandle: '.handle',                     //class of the element that will become your tab
            pathToTabImage: 'images/optionsTab2.jpg', //path to the image for the tab //Optionally can be set using css
            imageHeight: '130px',                     //height of tab image           //Optionally can be set using css
            imageWidth: '32px',                       //width of tab image            //Optionally can be set using css
            tabLocation: 'left',                      //side of screen where tab lives, top, right, bottom, or left
            speed: 300,                               //speed of animation
            action: 'click',                          //options: 'click' or 'hover', action to trigger animation
            topPos: '100px',                          //position from the top/ use if tabLocation is left or right
            leftPos: '80px',                          //position from left/ use if tabLocation is bottom or top
            fixedPosition: true                      //options: true makes it stick(fixed position) on scroll
        });

    });
    $(function () {
        $('.horizontal-dropdown').animatedHorizontalNav({
            speed: 250,
            useHoverIntent: true
        });
    });
});

function swapSource() {
    alert($(this).getattr("src"));
}
function loadRoutesFromData(data) {
    $.each(data, function (key, val) {
        if (val && val.ROUTE_NAME) {
            routes.push(val.ROUTE_NAME);
        }
    });
}

function showApiModeBanner() {
    $.getJSON('/api/status', function (status) {
        if (!status || !status.mode) {
            return;
        }
        var label = status.mode === 'live'
            ? 'Live Iowa RAMS API'
            : 'Local mock API';
        var el = $('#apiModeBanner');
        if (!el.length) {
            el = $('<div id="apiModeBanner" class="api-mode-banner"></div>');
            $('body').prepend(el);
        }
        el.text(label).attr('title', status.source || '');
    });
}

function getRoutes() {
    routes = [];
    $.ajaxSetup({ "async": false });
    $.getJSON(url, function (data) {
        loadRoutesFromData(data);
    });
    if (routes.length === 0) {
        $.getJSON(url2, function (data) {
            loadRoutesFromData(data);
        });
    }
    $.ajaxSetup({ "async": true });
    if (routes.length === 0) {
        console.error(
            'Roadalyzer: no routes loaded. Open http://localhost:3000 after "npm start", ' +
            'or check the Network tab for ' + url
        );
    }
    popRoutesSelection("none");
}

function radioClicks() {
    var filterVar;
    switch ($(this).val()) {
        case "Interstate":
            filterVar = "I ";
            break;
        case "US":
            filterVar = "US";
            break;
        case "State":
            filterVar = "IA";
            break;
        case "None":
            filterVar = "none";
            break;

    }
    popRoutesSelection(filterVar);

}
function popRoutesSelection(filter) {
    $('#minMiles').text("");
    $('#maxMiles').text("");
    $('#routesSelect').empty();
    if (filter != "none") {
        $('<option/>').val("Select a Route").html("Select a Route").appendTo('#routesSelect');
        for (i = 0; i < routes.length; i++) {
            if (routes[i].indexOf(filter) != -1) {
                $('<option/>').val(routes[i]).html(routes[i]).appendTo('#routesSelect');
            }
        }
    } else {
        $('<option/>').val("Select a Route").html("Select a Route").appendTo('#routesSelect');
        for (i = 0; i < routes.length; i++) {           
                $('<option/>').val(routes[i]).html(routes[i]).appendTo('#routesSelect');
            }
    }
    
}
function featClickAll() {
   
    $('.INPfeatOthers').removeAttr("checked");
    
}
function featClickOthers() {
    $('.INPfeatAll').removeAttr("checked");
}
function clearMinMaxForm() {
    minMiles = null;
    maxMiles = null;
    $('#minMiles').text('');
    $('#maxMiles').text('');
    $('#mileStart').val('');
    $('#mileEnd').val('');
}

function applyMinMaxToForm(min, max) {
    minMiles = min;
    maxMiles = max;
    var minLabel = Number(min);
    var maxLabel = Number(max);
    $('#minMiles').text(' Min: ' + (isNaN(minLabel) ? min : minLabel.toFixed(3)));
    $('#maxMiles').text(' Max: ' + (isNaN(maxLabel) ? max : maxLabel.toFixed(3)));
    $('#mileStart').val(min);
    $('#mileEnd').val(max);
}

function getMinMax() {
    var route = $('#routesSelect').val();
    if (!route || route === 'Select a Route') {
        clearMinMaxForm();
        return;
    }
    var minMaxurl = ROADALYZER_API.minMaxValues + encodeURIComponent(route);
    $.ajaxSetup({ async: false });
    $.getJSON(minMaxurl, function (data) {
        if (!data || !data.length) {
            clearMinMaxForm();
            return;
        }
        $.each(data, function (key, val) {
            applyMinMaxToForm(val.MIN, val.MAX);
        });
    });
    $.ajaxSetup({ async: true });
}
function changeScale() {
    var anchorMile = currentMile;
    if (isNaN(anchorMile)) {
        anchorMile = mileStart;
    }
    anchorMile = Math.max(mileStart, Math.min(mileEnd, anchorMile));
    currentMile = anchorMile;

    preserveScrubberOnRedraw = true;
    redraw = -1;
    $('#panelLinks').children().remove();
    scaleFactor = clampScaleFactor($('#changeScale').val(), mileStart, mileEnd);
    syncScaleSelects(scaleFactor);
    stages = drawCanvas(routeName, mileStart, mileEnd, scaleFactor, countyLine, interChange, rrXing, bridge, stream, signs, culv, redraw, stages, currPanel);
    preserveScrubberOnRedraw = false;
    repositionScrubberToMile(anchorMile);
}
function changePanel(panNum) {
    var anchorMile = currentMile;
    if (isNaN(anchorMile)) {
        anchorMile = mileStart;
    }
    anchorMile = Math.max(mileStart, Math.min(mileEnd, anchorMile));
    currentMile = anchorMile;

    preserveScrubberOnRedraw = true;
    redraw = -1;
    currPanel = panNum;
    tempPanel = panNum;
    $('#panelLinks').children().remove();
    stages = drawCanvas(routeName, mileStart, mileEnd, scaleFactor, countyLine, interChange, rrXing, bridge, stream, signs, culv, redraw, stages, panNum);
    preserveScrubberOnRedraw = false;
    repositionScrubberToMile(anchorMile);
}


