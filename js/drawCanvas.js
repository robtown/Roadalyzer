
var db1;
var db2;
var db1Layer;
var db2Layer;
var db1Line;
var db2Line;
var pos1,pos2;
var perPixel,scaleUnits,tempPanel;
/** Must match #canvas1 / #canvas1Div height in css/roadalyzer.css */
var TOP_CANVAS_HEIGHT = 245;
/** Tick hit area at top of bottom canvas (see addTick InchHit2 y/height). */
var BOTTOM_CANVAS_TICK_HEIGHT = 20;

/** Kinetic v4 appends a .kineticjs-content div; clear before creating a new Stage. */
function clearKineticContainer(containerId) {
    var el = document.getElementById(containerId);
    if (!el) {
        return;
    }
    while (el.firstChild) {
        el.removeChild(el.firstChild);
    }
}

/** Kinetic v4 ignores dragConstraint; lock scrubber layers to y=0 and clamp x. */
function horizontalScrubberDragBound(maxX) {
    return function (pos) {
        var x = pos.x;
        if (x < 0) {
            x = 0;
        } else if (x > maxX) {
            x = maxX;
        }
        return { x: x, y: 0 };
    };
}

/** Kinetic v4 starts drag on the clicked shape — the yellow rect must be draggable. */
var SCRUBBER_BAR_WIDTH = 24;
var SCRUBBER_LINE_CENTER = Math.floor(SCRUBBER_BAR_WIDTH / 2);

function createScrubberBar(height, dragMaxX, initX) {
    var startX = initX != null ? initX : 0;
    var layer = new Kinetic.Layer({ x: 0, y: 0 });

    var bar = new Kinetic.Rect({
        x: startX,
        y: 0,
        width: SCRUBBER_BAR_WIDTH,
        height: height,
        fill: '#FFD700',
        opacity: 0.7,
        stroke: '#B8860B',
        strokeWidth: 1,
        draggable: true,
        dragBoundFunc: horizontalScrubberDragBound(dragMaxX),
    });

    var blackLine = new Kinetic.Line({
        points: [startX + SCRUBBER_LINE_CENTER, 0, startX + SCRUBBER_LINE_CENTER, height],
        stroke: '#000',
        strokeWidth: 1,
        listening: false,
    });

    bar.on('dragmove', function () {
        syncScrubberBars(this, this.getX());
    });

    bar.on('dragend', function () {
        this.setY(0);
        syncScrubberBars(this, this.getX());
    });

    layer.add(bar);
    layer.add(blackLine);

    return { layer: layer, bar: bar, line: blackLine };
}

function syncScrubberBars(sourceBar, x) {
    if (!db1 || !db2) {
        return;
    }
    setScrubberX(db1, x);
    setScrubberX(db2, x);
    updateScrubberLinePositions(x);
    setGuideMileFromDiagram(x, perPixel, scaleUnits, tempPanel);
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

function drawCanvas(routeName, mileStart, mileEnd, scaleFactor, countyLine, interChange, rrXing, bridge, stream, sign, culv, redraw, stages, currPanel) {
    //function drawCanvas() {
    mileStart = parseFloat(mileStart);
    mileEnd = parseFloat(mileEnd);
    if (isNaN(mileStart) || isNaN(mileEnd) || mileEnd <= mileStart) {
        throw new Error('Invalid mile range: ' + mileStart + ' to ' + mileEnd);
    }

    var routeN = routeName.split(" ");
    if (routeName.charAt(1) == " ") {
        $('.routeShield').css("background-image", "url(images/InterstateShield.png)");
        $('.routeShield').css("padding-top", "3px");
        if (routeN[1].length > 2) {
            $('.routeShield').css("padding-left", "8px");
            $('.routeShield').css("width", "39px");
        } else if (routeN[1].length == 2) {
            $('.routeShield').css("padding-left", "13px");
            $('.routeShield').css("width", "35px");
        } 
        
    } else if (routeName.charAt(1) == "S") {
        $('.routeShield').css("background-image", "url(images/USshield.png)");
        $('.routeShield').css("color", "#000");
        //$('.routeShield').css("font-family", "ArialBlackRegular");
        $('.routeShield').css("font-weight", "bold");
        $('.routeShield').css("padding-top", "4px");
        if (routeN[1].length > 2) {
            $('.routeShield').css("padding-left", "10px");
            $('.routeShield').css("width", "38px");
        } else if (routeN[1].length == 2) {
            $('.routeShield').css("padding-left", "14px");
            $('.routeShield').css("width", "34px");
        } else {
            $('.routeShield').css("padding-left", "18px");
            $('.routeShield').css("width", "30px");
        }
        
    } else if (routeName.charAt(1) == "A") {
        $('.routeShield').css("background-image", "url(images/IowaShield.png)");
        $('.routeShield').css("color", "#000");
        $('.routeShield').css("font-weight", "bold");
        if (routeN[1].length > 2) {
            $('.routeShield').css("padding-left", "10px");
            $('.routeShield').css("width", "38px");
        } else if (routeN[1].length == 2) {
            $('.routeShield').css("padding-left", "14px");
            $('.routeShield').css("width", "34px");
        } else {
            $('.routeShield').css("padding-left", "18px");
            $('.routeShield').css("width", "30px");
        }
    }
    $("#begMile").text(parseFloat(mileStart).toFixed(3));
    $("#eMile").text(parseFloat(mileEnd).toFixed(3));
    $("#routeNo").text(routeN[1]);
    var stage, stage2;
    var totpanels = 0;
    var streetWidth = 0;
    var dragBarInitX = 0;
    tempPanel = currPanel;
    
    // This tests to see if the two stages have been instantiated and drawn to, if the stages array exists and has two
    // items in it, then we are redrawing the stage(s).
    if (stages != null && stages.length == 2 && redraw === -1) {
        stage = stages[0];
        stage2 = stages[1];
    } else {
        getItems(routeName, mileStart, mileEnd, countyLine, interChange, rrXing, bridge, stream, sign, culv);
    }
    $('#scaleDiv').css("display", "block");
    scaleFactor = clampScaleFactor(scaleFactor, mileStart, mileEnd);
    syncScaleSelects(scaleFactor);
    var scale = figureScaleFeet(scaleFactor);
    scaleUnits = figureScaleUnits(scaleFactor);
    perPixel = scale / 72;
    
    var windowWidth,bottWindowHeight;
    var totalMiles = mileEnd - mileStart;
    var totalFeet = totalMiles * 5280;
    var totalPixels = (totalFeet / scale) * 72 + 16;
    streetWidth = totalPixels - 16;
    if (scaleUnits == "mi") {
        var tempPixel = perPixel * .000189393940;
        perPixel = tempPixel;
    }
    if (totalPixels > 8064) {
        if (totalPixels % 8064 == 0) {            
            totpanels = totalPixels / 8064;
        } else {
            totpanels = parseInt(totalPixels / 8064) + 1;
        }
        //streetWidth = totalpixels - ((currPanel-1)*8064)
    } else {
        totpanels = 1;
        
    }
   // if (currPanel > totpanels) {
        //currPanel = 1;
    //}
    var toppanels = addPanels(totpanels);
    var bottompanels = addPanels(totpanels);
    

    // Go ahead and figure out the width of the street to display here:
    var street = addStreet(totpanels, currPanel, streetWidth);
    if (street.getWidth() < 1012) {
        if ($('#canvas1Div').width() > 1020) {
            windowWidth = $('#canvas1Div').width()+8;
        } else {
            windowWidth = 1020;
        }
     } else if (currPanel > 1 && currPanel != totpanels && totpanels > 1) {
         windowWidth = street.getWidth();
     }else {
         if (streetWidth > $('#canvas1Div').width()) {
             if (currPanel == totpanels || (currPanel == 1 && totpanels>1)) { windowWidth = street.getWidth() + 8; } else {
                 windowWidth = street.getWidth() + 16;
             }
         } else { windowWidth = $('#canvas1Div').width(); }
     }
     $('#canvas1').css("width", windowWidth);
     $('#canvas2').css("width", windowWidth);
     

    // Create Panel Links for tiling
    if (totpanels > 1) {
        for (var o = 1; o < totpanels + 1; o++) {
           var pMiles =  getPanelMiles(totpanels, totalMiles, totalFeet,totalPixels, o, scale,scaleUnits);
            var oLink = o;
            var link = $('<li><a href=\'javascript:changePanel(' + o + ');\'>' + pMiles.begMile + '-' + pMiles.endMile + '</a></li>');
            
            link.appendTo("#panelLinks");
        }
    }


    var stage1Height = TOP_CANVAS_HEIGHT;
    var stage2HeightPx = 200;
    if (stage == null) {
        clearKineticContainer('canvas1');
        stage = new Kinetic.Stage({
            container: "canvas1",
            fill: kineticPatternFill(can1BG, '#3d3d3d'),
            width: windowWidth,
            height: stage1Height
        });
    } else {
        var contOffset = $("#container").offset();
        var canvasOffset = $("#canvas2").offset();
        stage.removeChildren();
        stage.setSize(windowWidth, TOP_CANVAS_HEIGHT);
        dragBarInitX = Math.abs(contOffset.left - canvasOffset.left);
        if (dragBarInitX > windowWidth) {
            dragBarInitX = windowWidth - 26;
        }
        stage.draw();
    }
    if (stage2 == null) {
        clearKineticContainer('canvas2');
        stage2 = new Kinetic.Stage({
            container: "canvas2",
            width: windowWidth,
            height: stage2HeightPx
        });
    } else {
        stage2.removeChildren();
    }
    
    // Moving in a different direction. three new layers to use for the Map and specifications bars.
    
    var mapViewLayer = new Kinetic.Layer();
    var specViewLayer = new Kinetic.Layer();
    var ticksLayer = new Kinetic.Layer();
    var ticksLayer2 = new Kinetic.Layer();

    // GUI Elements... Dragbars, etc...
    var road = new Kinetic.Rect({
        x: 0,
        y: 0,
        width: stage.attrs.width,
        height: stage.attrs.height,
        fill: kineticPatternFill(can1BG, '#3d3d3d'),
        draggable: false
    });
    var streetLayer = new Kinetic.Layer();
    streetLayer.add(road);
    
    var messageLayer = new Kinetic.Layer();
    var messageLayer2 = new Kinetic.Layer();
    var dataElementsLayer = new Kinetic.Layer();
    bottWindowHeight = addDataBars(stage2, dataElementsLayer, scale, scaleUnits, windowWidth, messageLayer2,currPanel);

    // Bubble for Data layers toolTIP
    var dataBubble = new Image();
    var dataBubbleL = new Image();
    var dataBubbleR = new Image();
    var image;
    dataBubble.src = "images/stats-Bubble1.png";
    dataBubbleL.src = "images/stats-BubbleLeft.png";
    dataBubbleR.src = "images/stats-BubbleRight.png";
   

    bubble = new Kinetic.Image({
        x: 0,
        y: 0,
        image: dataBubble,
        width: 160,
        height: 78,
        visible: false
    });
    bubbleL = new Kinetic.Image({
        x: 0,
        y: 0,
        image: dataBubbleL,
        width: 160,
        height: 72,
        visible: false
    });
    bubbleR = new Kinetic.Image({
        x: 0,
        y: 0,
        image: dataBubbleR,
        width: 160,
        height: 72,
        visible: false
    });
    var tooltip = new Kinetic.Text({
        x: 7,
        y:7,
        text: "",
        textFill: "black",
        fontFamily: "Arial",
        fontSize: 9,
        padding: 5,
        visible: false,
        alpha: 0.75
    });
    var tooltip2 = new Kinetic.Text({
        x: 7,
        y: 20,
        text: "",
        textFill: "black",
        fontFamily: "Arial",
        fontSize: 9,
        padding: 5,
        visible: false,
        alpha: 0.75
    });
    var tooltip3 = new Kinetic.Text({
        x: 7,
        y: 33,
        text: "",
        textFill: "black",
        fontFamily: "Arial",
        fontSize: 9,
        padding: 5,
        visible: false,
        alpha: 0.75
    });
    messageLayer2.add(bubble);
    messageLayer2.add(bubbleL);
    messageLayer2.add(bubbleR);
    messageLayer2.add(tooltip);
    messageLayer2.add(tooltip2);
    messageLayer2.add(tooltip3);

    //Objects for yellow drag boxes
    var dragWidth;
    var testwidth = stage.getWidth();
    var test2width = $('#canvas1Div').width();
    if (street.getWidth() < stage.getWidth()) {
        dragWidth = street.getWidth();
    } else {
        dragWidth = stage.getWidth() - 22;
    }
    scrubberMaxX = Math.max(0, dragWidth - 24);
    var scrubInitX = 0;
    if (redraw === -1) {
        scrubInitX = milesToScrubberX(currentMile, perPixel, scaleUnits, currPanel, scrubberMaxX);
    } else {
        scrubInitX = dragBarInitX;
    }
    stage2HeightPx = Math.max(bottWindowHeight, BOTTOM_CANVAS_TICK_HEIGHT + 40);
    var scrub1 = createScrubberBar(stage1Height, scrubberMaxX, scrubInitX);
    var scrub2 = createScrubberBar(stage2HeightPx, scrubberMaxX, scrubInitX);

    db1Layer = scrub1.layer;
    db2Layer = scrub2.layer;
    db1 = scrub1.bar;
    db2 = scrub2.bar;
    db1Line = scrub1.line;
    db2Line = scrub2.line;

    // GUI elements.
    ticksLayer.clear();
    messageLayer.clear();
    //culvertLayer.clear();
    
    streetLayer.add(street);
    stage.add(streetLayer);

    //Adding elements from the DB:
    
    if (interchanges.length > 0) {
        var interchangesLayer = new Kinetic.Layer();
        addInterchanges(stage, interchangesLayer, scale, totalPixels, windowWidth, messageLayer, interchanges,currPanel);
        stage.add(interchangesLayer);
        interchangesLayer.draw();
    }
    if (culverts.length > 0) {
        var culvertLayer = new Kinetic.Layer();
        addCulverts(stage, culvertLayer, scale, totalPixels, windowWidth, messageLayer, culverts,currPanel);
        stage.add(culvertLayer);
        culvertLayer.draw();
    }
    if (signs.length > 0) {
        var signsLayer = new Kinetic.Layer();
        addSigns(stage, signsLayer, scale, totalPixels, windowWidth, messageLayer, signs,currPanel);
        stage.add(signsLayer);
        signsLayer.draw();
    }
    stage.add(messageLayer);
    stage2.add(messageLayer2);
    addTickMarks(stage, stage2, ticksLayer, ticksLayer2, messageLayer, scale, scaleUnits, windowWidth, currPanel);
    stage.add(db1Layer);
    stage2.add(db2Layer);
    db1Layer.moveToTop();
    db2Layer.moveToTop();

    stage2.setSize(windowWidth, stage2HeightPx);
    $('#canvas2').css('height', stage2HeightPx + 'px');
    $('#canvas2Div').css({ height: stage2HeightPx + 'px', minHeight: stage2HeightPx + 'px' });

    stage.draw();
    stage2.draw();

    document.getElementById("item1").addEventListener("click", function () {
        /*
         * since the stage toDataURL() method is asynchronous, we need
         * to provide a callback
         */
        stage.toDataURL({
            
            callback: function (data) {
                // do something with the data
                //window.open(data);
                document.getElementById("img_preview").src = data;
                

            }
        });
    }, false);
    // This function relocates the yellow bar(s) on inititialization and panel updates.
    //$(function () {
       // var oldHUDpos = HUDtest.attrs.x;
        pos1 = $("#container").offset();
        //var position1b = $("#canvas1").offset();
        if (preserveScrubberOnRedraw) {
            repositionScrubberToMile(currentMile);
        } else {
            setGuideMileFromDiagram(db1.getX(), perPixel, scaleUnits, currPanel);
            if (routePoints.length > 0) {
                moveLocator(currentMile);
            }
        }
       // $("#testText2").text("Container DIV: " + position1.left);
            
        
    //})
    $('#canvas1').css({ height: TOP_CANVAS_HEIGHT + 'px', minHeight: TOP_CANVAS_HEIGHT + 'px' });
    $('#canvas1Div').css('height', TOP_CANVAS_HEIGHT + 'px');

    var stages = new Array(stage,stage2);
    return stages;

   

}
$(function () {

    $('#canvas1Div').scroll(function () {
       // alert("scrolling");
        var position2 = $("#canvas1").offset();
        var position2b = $("#canvas2").offset();
        var rightSide = $('#canvas1Div').width() - 20;
        if (db1.attrs.x < Math.abs(pos1.left - position2.left)) {
            $("#bar2").text("Scrolling: " + position2.left);
            var newX = (Math.abs(pos1.left - position2.left) * perPixel) / 5280 + " " + scaleUnits;
            moveBox(db1, db2,"both",Math.abs(pos1.left - position2.left), perPixel, scaleUnits, tempPanel);
            //moveBox2(db2, Math.abs(pos1.left - position2b.left), perPixel, scaleUnits, tempPanel);
        }
        if (db1.attrs.x > Math.abs(pos1.left - position2.left) + rightSide) {
            $("#bar3").text("Scrolling: " + (Math.abs(pos1.left - position2.left) + rightSide));
            moveBox(db1,db2,"both", Math.abs(pos1.left - position2.left) + (rightSide - 16), perPixel, scaleUnits, tempPanel);
            //moveBox2(db2, Math.abs(pos1.left - position2b.left) + (rightSide - 16), perPixel, scaleUnits, tempPanel);
        }
    });
});