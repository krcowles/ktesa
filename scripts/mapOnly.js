"use strict";
/// <reference path="./map.d.ts" />
/**
 * @fileoverview This routine initializes the google map to view the state
 * of New Mexico, places markers on hike locations, and clusters the markers
 * together displaying the number of markers in the group. It also draws hike
 * tracks when zoomed in, and then also when panned. The clusterer is now
 * supported by the google maps javascript API.
 * (see Pan and Zoom handlers below)..
 *
 * @author Ken Cowles
 *
 * @version 1.0 Responsive design intro (new menu, etc.)
 * @version 1.1 Typescripted
 * @version 2.0 Rework asynchronous map handlers per map.ts
 * @version 3.0 Support for New GoogleMap marker type (AdvancedMarkerElement)
 * @version 4.0 Eliminated logo, increased space for map
 * @version 5.0 Addressed some layout issues for map pages
 * @version 6.0 Incorporate updates from desktop map to produce clusterers
 */
// <a href="https://www.flaticon.com/free-icons/marker" title="marker icons">Marker icons created by Vector Stall - Flaticon</a>
const hike_mrkr_icon = "../images/blue_nobg.png";
const clus_mrkr_icon = "../images/star8.png";
const initialValue = 0;
const zoomThresh = 13; // Default zoom level for drawing tracks
// Hike Track Colors on Map: [NOTE: Yellow is reserved for highlighting]
const colors = [
    'Red', 'Blue', 'DarkGreen', 'HotPink', 'DarkBlue', 'Chocolate', 'DarkViolet', 'Black'
];
var markers;
var map;
var mapEl = document.getElementById('map');
// track vars
var drawnHikes = []; // hike numbers which have had tracks created
var drawnTracks = []; // array of objects: {hike:hikeno , track:polyline}
var zoomedHikes;
// globals to register when a zoom needs to call highlightTrack
var applyHighlighting = false;
var hilite_obj = {}; // global object holding hike object & marker type
var hilited = [];
var zoom_level;
// other
var first_load = true;
var panning = false;
const clusterPixelPadding = { top: 50, right: 50, bottom: 50, left: 50 };
var pendingClusterBounds = null;
// global
const navht = $('#nav').outerHeight(true);
function setMapHeight() {
    const mapview = window.innerHeight;
    $('body').height(mapview);
    const map_ht = mapview - navht + "px";
    $('#map').css('height', map_ht);
}
setMapHeight();
window.addEventListener('orientationchange', function () {
    setMapHeight();
});
$(window).on('resize', function () {
    setMapHeight();
});
// Custom tick mark for map tracks
var mapTick = {
    path: 'M 0,0 -5,11 0,8 5,11 Z',
    fillcolor: 'Red',
    fillOpacity: 0.8,
    scale: 1,
    strokeColor: 'Red',
    strokeWeight: 2
};
var locaters = []; // global used to popup info window on map when hike is searched
/**
 * Collect the number of hikes associated with a clusterer for labelling purposes
 */
const makeClusterLabel = (markers) => {
    var total = [];
    markers.forEach(function (mrkr) {
        total.push(Number(mrkr.hikes));
    });
    var hike_total = total.reduce((accumulator, currentValue) => accumulator + currentValue, initialValue);
    return hike_total;
};
/**
 * Create a DOM element containing a marker or clusterer icon with a mrkr_cnt div showing
 * the number of hikes associated with it
 */
const build_content = (glyph, count) => {
    var gtop = '';
    var glft = '';
    var gsize = '';
    var gpadding = "0 3px 0 3px";
    if (glyph === hike_mrkr_icon) { // single marker or cluster marker
        gtop = "10px";
        glft = "13px";
        gsize = "11px";
    }
    else {
        gtop = "10px";
        if (count < 10) {
            glft = "12px";
            gsize = "11px;";
        }
        else if (count < 100) {
            glft = "10px";
            gsize = "10px;";
            gpadding = "0 2px 0 2px";
        }
        else {
            gtop = "11px";
            glft = "9px";
            gsize = "9px";
            gpadding = "0 2px 0 2px";
        }
    }
    var content = document.createElement("div");
    var icon = document.createElement("img");
    var mrkr_cnt = document.createElement("div");
    var mrkr_txt = document.createTextNode(String(count));
    mrkr_cnt.style.background = "white";
    mrkr_cnt.style.position = "absolute";
    mrkr_cnt.style.top = gtop;
    mrkr_cnt.style.left = glft;
    mrkr_cnt.style.fontSize = gsize;
    mrkr_cnt.style.padding = gpadding;
    mrkr_cnt.style.borderRadius = "6px";
    mrkr_cnt.appendChild(mrkr_txt);
    icon.style.zIndex = "900";
    icon.src = glyph;
    content.appendChild(icon);
    content.appendChild(mrkr_cnt);
    return content;
};
/**
 * Use the arrays passed in to the home page by php: one for each type
 * of marker to be displayed (Clustered, Normal):
 * 		CL Array: Clustered hike pages
 * 		NM Array: Normal hike pages
 * And one for creating tracks:
 * 		tracks Array: ordered list of json file names
 */
const nm_marker_data = [];
NM.forEach(function (hikeobj) {
    var mrkr_loc = hikeobj.loc;
    var iwContent = '<div id="iwNH"><a href="hikePageTemplate.php?hikeIndx='
        + hikeobj.indx + '" target="_blank">' + hikeobj.name + '</a><br />';
    iwContent += 'Length: ' + hikeobj.lgth + ' miles<br />';
    iwContent += 'Elevation Change: ' + hikeobj.elev + ' ft<br />';
    iwContent += 'Difficulty: ' + hikeobj.diff + '<br />';
    iwContent += '<a href="' + hikeobj.dirs + '">Directions</a></div>';
    var nm_title = hikeobj.name;
    var nm_marker = { position: mrkr_loc, iw_content: iwContent, title: nm_title };
    nm_marker_data.push(nm_marker);
});
const cl_marker_data = [];
CL.forEach(function (clobj) {
    const mrkr_loc = clobj.loc;
    const hikecnt = clobj.hikes.length;
    let iwContent = '<div id="iwCH">';
    var link;
    if (clobj.page > 0) {
        link = "hikePageTemplate.php?clus=y&hikeIndx=";
        iwContent += '<a href="' + link + clobj.page + '">' +
            clobj.group + '</a>';
    }
    else {
        iwContent += clobj.group + "<br/>";
    }
    link = "hikePageTemplate.php?hikeIndx=";
    clobj.hikes.forEach(function (clobj) {
        iwContent += '<br/><a href="' + link + clobj.indx + '" target="_blank">' +
            clobj.name + '</a>';
        iwContent += ' Lgth: ' + clobj.lgth + ' miles; Elev Chg: ' +
            clobj.elev + ' ft; Diff: ' + clobj.diff;
    });
    var cl_marker = { position: mrkr_loc, iw_content: iwContent,
        title: clobj.group, hikecnt: hikecnt };
    cl_marker_data.push(cl_marker);
});
// //////////////////////////  INITIALIZE THE MAP /////////////////////////////
function initMap() {
    const nmCtr = { lat: 34.450, lng: -106.042 };
    var options = {
        center: nmCtr,
        zoom: 8,
        mapId: "39681f98dcd429f8", // vector map; all styling
        // optional settings:
        cameraControl: false,
        isFractionalZoomEnabled: true,
        zoomControl: true,
        scaleControl: true,
        fullscreenControl: true,
        streetViewControl: false,
        rotateControl: false,
        mapTypeControl: false,
        mapTypeId: 'terrain',
    };
    map = new google.maps.Map(mapEl, options);
    /**
     * In order to reduce the somewhat extensive comments explaining map
     * listeners, use the ordinal to refer to the list of comments at the
     * end of the file.
     */
    google.maps.event.addListenerOnce(map, 'idle', function () {
        first_load = false;
    });
    map.addListener('dragstart', function () {
        panning = true;
    });
    map.addListener('dragend', function () {
        setIdleListener('de'); // Drag End...
    });
    map.addListener('center_changed', function () {
        if (panning) { // when panning, simply wait for the dragend event
            return;
        }
        else {
            if (window.newBounds) {
                // if a center change only, initiate side table formation
                setIdleListener('cc'); // Center Change
                window.newBounds = false;
            }
        }
    });
    map.addListener('zoom_changed', function () {
        setIdleListener('zm'); // 'zm' not actually used...
    });
    // New method to replace deprecated kml layer	
    const nmBorderPath = [
        { lat: 32.4420444958635, lng: -109.049495308693 },
        { lat: 31.3434530504803, lng: -109.045615049533 },
        { lat: 31.3438536159949, lng: -108.210647795015 },
        { lat: 31.7869032382901, lng: -108.203254915468 },
        { lat: 31.7850830856735, lng: -107.283567177026 },
        { lat: 31.7863052774039, lng: -106.539514775671 },
        { lat: 31.8178343839605, lng: -106.614986549809 },
        { lat: 31.8447405331725, lng: -106.61612370633 },
        { lat: 31.8952054369513, lng: -106.64407909206 },
        { lat: 31.9141010099202, lng: -106.633748923526 },
        { lat: 31.9722199884253, lng: -106.632605287073 },
        { lat: 31.9803297275266, lng: -106.650061890884 },
        { lat: 32.0010887853062, lng: -106.623625658904 },
        { lat: 32.0007470652221, lng: -106.378387283311 },
        { lat: 32.0016580242852, lng: -106.00324037618 },
        { lat: 32.004382108736, lng: -104.922304814538 },
        { lat: 32.0032650272727, lng: -104.85106805229 },
        { lat: 32.0074034895819, lng: -104.019296949948 },
        { lat: 32.0060152222294, lng: -103.981377077849 },
        { lat: 32.0062289025373, lng: -103.729444279739 },
        { lat: 32.0042814747499, lng: -103.332549418381 },
        { lat: 32.0020227787787, lng: -103.058413767661 },
        { lat: 32.0851168230641, lng: -103.055640531826 },
        { lat: 32.5155455179839, lng: -103.060018185604 },
        { lat: 32.9536389141087, lng: -103.049330863501 },
        { lat: 33.3778314740626, lng: -103.043100992793 },
        { lat: 33.5658431867775, lng: -103.038736452727 },
        { lat: 33.8261815911813, lng: -103.033258497866 },
        { lat: 34.3078204763021, lng: -103.029645833697 },
        { lat: 34.7453327558501, lng: -103.022657024631 },
        { lat: 34.9647798759331, lng: -103.025251273923 },
        { lat: 35.1772655150643, lng: -103.026151164684 },
        { lat: 35.6236480179456, lng: -103.02229404801 },
        { lat: 35.742327299615, lng: -103.022612263713 },
        { lat: 36.0560618512093, lng: -103.024047954518 },
        { lat: 36.4915918464103, lng: -103.027286789536 },
        { lat: 36.4923701848871, lng: -102.997400999016 },
        { lat: 36.9985238353847, lng: -102.997709442614 },
        { lat: 36.9997601837273, lng: -103.07786588474 },
        { lat: 36.9944690622369, lng: -103.993635035945 },
        { lat: 36.9932073726899, lng: -105.146172547082 },
        { lat: 36.992604521715, lng: -105.213091465415 },
        { lat: 36.9945603614965, lng: -105.713459997846 },
        { lat: 36.992289650437, lng: -105.992000086492 },
        { lat: 36.9915042439681, lng: -106.472176939021 },
        { lat: 36.9895015941857, lng: -106.86124887722 },
        { lat: 36.9990837907051, lng: -106.89037023567 },
        { lat: 36.9975257849804, lng: -107.410820543541 },
        { lat: 36.9987767566937, lng: -107.472460293817 },
        { lat: 36.999471575633, lng: -108.372472924296 },
        { lat: 36.9966409005893, lng: -109.048480115363 },
        { lat: 35.9966639816639, lng: -109.047846506598 },
        { lat: 34.9546462439613, lng: -109.046640810431 },
        { lat: 34.5917805775226, lng: -109.048652751175 },
        { lat: 33.7833019238717, lng: -109.050349253456 },
        { lat: 33.205164822801, lng: -109.050525833602 },
        { lat: 32.7795505537932, lng: -109.051346155985 },
        { lat: 32.4420444958635, lng: -109.049495308693 }
    ];
    new google.maps.Polygon({
        paths: nmBorderPath,
        strokeColor: '#00cc00',
        strokeOpacity: 0.4,
        strokeWeight: 2,
        fillColor: '#002200',
        fillOpacity: 0,
        map: map
    });
    // end new method
    const infoWindow = new google.maps.InfoWindow({
        content: "",
        disableAutoPan: true,
        maxWidth: 400
    });
    google.maps.event.addListener(infoWindow, 'domready', function () {
        // Get the InfoWindow container element
        const iwOuter = document.querySelector('.gm-style-iw-c');
        if (iwOuter) {
            infoHeight = iwOuter.offsetHeight;
            infoSet.resolve();
            //console.log('InfoWindow height:', infoHeight);
        }
    });
    // ///////////////////////////   MARKER CREATION   ////////////////////////////
    const nm_markers = nm_marker_data.map((mrkr_data) => {
        const position = mrkr_data.position;
        const nm_title = mrkr_data.title;
        // THE MARKER:
        const marker = new google.maps.marker.AdvancedMarkerElement({
            position: position,
            map: map,
            content: build_content(hike_mrkr_icon, 1),
            title: nm_title,
            gmpClickable: true
        });
        marker.hikes = 1;
        // MARKER SEARCH:
        const srchmrkr = {
            hikeid: nm_title,
            clicked: false,
            pin: marker
        };
        locaters.push(srchmrkr);
        // CLICK ON MARKER:
        const openMarker = () => {
            zoom_level = map.getZoom();
            window.newBounds = zoom_level >= zoomThresh;
            map.setCenter(position);
            if (!window.newBounds) {
                map.setZoom(zoomThresh);
            }
            srchmrkr.clicked = true;
            const showInfo = () => {
                $('#imphike').css({
                    top: '12px',
                    left: '12px'
                });
                infoWindow.setContent(mrkr_data.iw_content);
                infoWindow.setPosition(position);
                infoWindow.setOptions({ pixelOffset: new google.maps.Size(0, -35) });
                infoWindow.open({ map }); // no anchor: clusterer redraws can't close it
            };
            if (window.newBounds && map.getCenter()?.equals(new google.maps.LatLng(mrkr_data.position))) {
                showInfo(); // view won't change, so 'idle' may not fire
            }
            else {
                google.maps.event.addListenerOnce(map, 'idle', showInfo);
            }
        };
        srchmrkr.open = openMarker;
        //const itemno = locaters.length -1;
        // CLICK ON MARKER:
        marker.addEventListener("gmp-click", openMarker);
        // INFO WINDOW CLOSE:
        infoWindow.addListener('closeclick', function () {
            srchmrkr.clicked = false;
            $('#imphike').css({
                top: '60px',
                left: '40px'
            });
        });
        return marker;
    });
    const cl_markers = cl_marker_data.map((mrkr_data) => {
        const position = mrkr_data.position;
        const cl_title = mrkr_data.title;
        const hike_count = mrkr_data.hikecnt;
        // THE MARKER:
        const marker = new google.maps.marker.AdvancedMarkerElement({
            position: position,
            map: map,
            content: build_content(hike_mrkr_icon, hike_count),
            title: cl_title,
            gmpClickable: true
        });
        marker.hikes = hike_count;
        // MARKER SEARCH:
        const srchmrkr = {
            hikeid: cl_title,
            clicked: false,
            pin: marker
        };
        locaters.push(srchmrkr);
        // CLICK ON MARKER:
        const openMarker = () => {
            zoom_level = map.getZoom();
            window.newBounds = zoom_level >= zoomThresh;
            map.setCenter(position);
            if (!window.newBounds) {
                map.setZoom(zoomThresh);
            }
            srchmrkr.clicked = true;
            const showInfo = () => {
                $('#imphike').css({
                    top: '12px',
                    left: '12px'
                });
                infoWindow.setContent(mrkr_data.iw_content);
                infoWindow.setPosition(position);
                infoWindow.setOptions({ pixelOffset: new google.maps.Size(0, -35) });
                infoWindow.open({ map }); // no anchor: clusterer redraws can't close it
            };
            if (window.newBounds && map.getCenter()?.equals(new google.maps.LatLng(mrkr_data.position))) {
                showInfo(); // view won't change, so 'idle' may not fire
            }
            else {
                google.maps.event.addListenerOnce(map, 'idle', showInfo);
            }
        };
        srchmrkr.open = openMarker;
        marker.addEventListener("gmp-click", openMarker);
        // INFO WINDOW CLOSE:
        infoWindow.addListener('closeclick', function () {
            $('#imphike').css({
                top: '60px',
                left: '40px'
            });
            srchmrkr.clicked = false;
        });
        //const itemno = locaters.length -1;
        return marker;
    });
    const markers = [...nm_markers, ...cl_markers];
    const renderer = {
        /**
         * render( CLUSTER, stats, map) where CLUSTER 'Accessors' are bounds, count, position
         * and 'cluster' contains various properties, including _position, and markers[]
         */
        render: function (cluster) {
            var marker_label = makeClusterLabel(cluster.markers);
            return new google.maps.marker.AdvancedMarkerElement({
                position: cluster._position,
                map: map,
                content: build_content(clus_mrkr_icon, marker_label),
                title: "Cluster"
            });
        }
    };
    // Add a marker clusterer to manage the markers.
    new markerClusterer.MarkerClusterer({
        map: map,
        markers: markers,
        // typescript typing is problematic for onClusterClick, so cluster type is 'any'
        onClusterClick: (_event, cluster, map) => {
            const bounds = new google.maps.LatLngBounds();
            cluster.markers.forEach((marker) => {
                if (marker.position) {
                    bounds.extend(marker.position);
                }
            });
            pendingClusterBounds = bounds; // remembered so tracks can be folded in once they're drawn
            map.fitBounds(bounds, clusterPixelPadding);
        },
        algorithmOptions: { maxZoom: 12 }, // no apparent effect...
        renderer: renderer
    });
    function setIdleListener(event_type) {
        if (first_load) {
            var init_idle = google.maps.event.addListener(map, 'idle', function () {
                // first load always has zoom < zoomThresh
                first_load = false;
                google.maps.event.removeListener(init_idle);
            });
        }
        else {
            var idle = google.maps.event.addListener(map, 'idle', async function () {
                var curZoom = map.getZoom();
                var zoomTracks = curZoom >= zoomThresh ? true : false;
                var perim = String(map.getBounds());
                var tracksInBounds = hikesInBounds(perim, curZoom);
                var hnos = tracksInBounds[0];
                var iws = tracksInBounds[2];
                var hno_colors = tracksInBounds[1];
                if (zoomTracks && hnos.length > 0) {
                    $.when(zoom_track(hnos, iws, hno_colors)).then(function () {
                        // Expand bounds to include drawn tracks for cluster clicks
                        if (pendingClusterBounds) {
                            const combined = new google.maps.LatLngBounds(pendingClusterBounds.getSouthWest(), pendingClusterBounds.getNorthEast());
                            let grew = false;
                            hnos.forEach(function (hno) {
                                const drawn = drawnTracks.find(t => t.hike === hno);
                                drawn?.track.getPath().forEach(function (pt) {
                                    if (!combined.contains(pt)) {
                                        grew = true;
                                    }
                                    combined.extend(pt);
                                });
                            });
                            pendingClusterBounds = null;
                            if (grew) {
                                map.fitBounds(combined, clusterPixelPadding);
                            }
                        }
                        if (event_type === 'de') {
                            panning = false;
                        }
                        else {
                            if (applyHighlighting) {
                                restoreTracks();
                                highlightTracks();
                            }
                        }
                        google.maps.event.removeListener(idle);
                    });
                }
                else {
                    pendingClusterBounds = null;
                    if (event_type === 'de') {
                        panning = false;
                    }
                    google.maps.event.removeListener(idle);
                }
            });
        }
    }
}
// ////////////////////// END OF MAP INITIALIZATION  ///////////////////////
// ///////////////////////////  TRACK DRAWING  /////////////////////////////
/**
 * The following two functions will determine which hikes in the viewing area
 * are in bounds, and whether or not the zoom level allows for track drawing.
 */
function IncludedHike(hike, zoom, north, south, east, west) {
    var isInBounds = false;
    if (zoom >= zoomThresh) {
        // test if displayed track's corner is in bounds
        let map_box = hike.bounds;
        let nw_corner = { lat: map_box[0], lng: map_box[3] };
        let ne_corner = { lat: map_box[0], lng: map_box[2] };
        let sw_corner = { lat: map_box[1], lng: map_box[3] };
        let se_corner = { lat: map_box[1], lng: map_box[2] };
        if (nw_corner.lat <= north && nw_corner.lat >= south &&
            nw_corner.lng <= east && nw_corner.lng >= west ||
            ne_corner.lat <= north && ne_corner.lat >= south &&
                ne_corner.lng <= east && ne_corner.lng >= west ||
            sw_corner.lat <= north && sw_corner.lat >= south &&
                sw_corner.lng <= east && sw_corner.lng >= west ||
            se_corner.lat <= north && se_corner.lat >= south &&
                se_corner.lng <= east && se_corner.lng >= west) {
            isInBounds = true;
        }
    }
    else {
        // tracks not displayed
        let lat = hike.loc.lat;
        let lng = hike.loc.lng;
        if (lng <= east && lng >= west && lat <= north && lat >= south) {
            isInBounds = true;
        }
    }
    return isInBounds;
}
;
function getInfoWin(hike, zoom, type) {
    if (zoom) {
        let iw = type === 'CL' ? '<div id="iwCH">' : '<div id="iwNH">';
        let iw_data = iw + '<a href="../pages/hikePageTemplate.php?hikeIndx=' +
            hike.indx + '" target="_blank">' + hike.name + '</a><br />Length: ' +
            hike.lgth + ' miles<br />Elev Chg: ' + hike.elev +
            '<br />Difficulty: ' + hike.diff + '</div>';
        return iw_data;
    }
    else
        return '';
}
function hikesInBounds(bounds, zoom) {
    var hikes = [];
    var hikeInfoWins = [];
    var trkColors = [];
    var beginA = bounds.indexOf('((') + 2;
    var leftParm = bounds.substring(beginA, bounds.length);
    var beginB = leftParm.indexOf('(') + 1;
    var rightParm = leftParm.substring(beginB, leftParm.length);
    var south = parseFloat(leftParm);
    var north = parseFloat(rightParm);
    var westIndx = leftParm.indexOf(',') + 1;
    var westStr = leftParm.substring(westIndx, leftParm.length);
    var west = parseFloat(westStr);
    var eastIndx = rightParm.indexOf(',') + 1;
    var eastStr = rightParm.substring(eastIndx, rightParm.length);
    var east = parseFloat(eastStr);
    var max_color = colors.length - 1;
    var color_indx = Math.floor(Math.random() * max_color);
    CL.forEach(function (clus) {
        clus.hikes.forEach(function (hike) {
            if (IncludedHike(hike, zoom, north, south, east, west)) {
                let htype = "CL";
                hikes.push(hike.indx);
                hikeInfoWins.push(getInfoWin(hike, zoom, htype));
                trkColors.push(colors[color_indx++]);
                if (color_indx > max_color) { // rotate through colors
                    color_indx = 0;
                }
            }
        });
    });
    NM.forEach(function (hike) {
        if (IncludedHike(hike, zoom_level, north, south, east, west)) {
            let htype = "NM";
            hikes.push(hike.indx);
            hikeInfoWins.push(getInfoWin(hike, zoom, htype));
            trkColors.push(colors[color_indx++]);
            if (color_indx > max_color) { // rotate through colors
                color_indx = 0;
            }
        }
    });
    return [hikes, trkColors, hikeInfoWins];
}
/**
 * This file will create tracks for the input arrays of hike objects and clusters.
 * If a track has already been created, it will not be created again.
 */
function zoom_track(hikenos, infoWins, trackcolors) {
    var promises = [];
    for (let i = 0, j = 0; i < hikenos.length; i++, j++) {
        if (!drawnHikes.includes(hikenos[i])) {
            if (tracks[hikenos[i]] !== '') { // tracks => map.d.ts
                let trackDef = $.Deferred();
                promises.push(trackDef);
                let trackfile = '../json/' + tracks[hikenos[i]];
                drawnHikes.push(hikenos[i]);
                if (j === trackcolors.length) {
                    j = 0; // rollover colors when # of tracks > # of colors
                }
                drawTrack(trackfile, infoWins[i], trackcolors[j], hikenos[i], trackDef);
            }
        }
    }
    return $.when.apply($, promises);
}
/**
 * This function draws the track for the hike
 */
function drawTrack(json_filename, info_win, color, hikeno, deferred) {
    let sgltrack;
    $.ajax({
        dataType: "json",
        url: json_filename,
        success: function (trackDat) {
            sgltrack = new google.maps.Polyline({
                icons: [{
                        icon: mapTick,
                        offset: '0%',
                        repeat: '15%'
                    }],
                path: trackDat.trk,
                geodesic: true,
                strokeColor: color,
                strokeOpacity: .6,
                strokeWeight: 3,
                zIndex: 1
            });
            sgltrack.setMap(map);
            // create the mouseover text:
            let iw = new google.maps.InfoWindow({
                content: info_win
            });
            sgltrack.addListener('mouseover', function (mo) {
                let trkPtr = mo.latLng;
                iw.setPosition(trkPtr);
                iw.open(map);
            });
            sgltrack.addListener('mouseout', function () {
                iw.close();
            });
            let newtrack = { hike: hikeno, track: sgltrack };
            drawnTracks.push(newtrack);
            deferred.resolve();
        },
        error: function (_jqXHR, _textStatus, _errorThrown) {
            let msg = 'Did not succeed in getting track data: ' +
                json_filename + "\nWe apologize for any inconvenience\n" +
                "The webmaster has been notified; please try again later";
            alert(msg);
            var ajaxerr = "Trying to access " + json_filename +
                ";\nError text: " + _textStatus + "; Error: " +
                _errorThrown + ";\njqXHR: " + _jqXHR.responseText;
            var errobj = { err: ajaxerr };
            $.post('../php/ajaxError.php', errobj);
        }
    });
    return;
}
/**
 * This function emphasizes the hike track(s) when the user searches for
 * a hike with the search bar, or zooms to it via the zoom icon in the
 * side table. If the track has not been drawn yet, it is drawn.
 * NOTE: A javascript anomaly - passing in a single object in an array
 * results in the function receiving the object, but not as an array.
 * Hence a 'type' identifier is used here
 */
function highlightTracks() {
    if (!$.isEmptyObject(hilite_obj)) {
        if (hilite_obj.type === 'cl') { // object is an array of objects
            // wait for tracks to be drawn, if not already...
            let cluster = hilite_obj.obj;
            cluster.forEach(function (track) {
                let polyno = track.indx;
                for (let k = 0; k < drawnTracks.length; k++) {
                    if (drawnTracks[k].hike == polyno) {
                        let polyline = drawnTracks[k].track;
                        polyline.setOptions({
                            strokeWeight: 4,
                            strokeColor: '#FFFF00',
                            strokeOpacity: 1,
                            zIndex: 10
                        });
                        hilited.push(polyline);
                        break;
                    }
                }
            });
        }
        else { // mrkr === 'nm'; object is a single object
            // wait for tracks to be drawn, if not already...
            let nmobj = hilite_obj.obj;
            let polyno = nmobj.indx;
            for (let k = 0; k < drawnTracks.length; k++) {
                if (drawnTracks[k].hike == polyno) {
                    let polyline = drawnTracks[k].track;
                    polyline.setOptions({
                        strokeWeight: 4,
                        strokeColor: '#FFFF00',
                        strokeOpacity: 1,
                        zIndex: 10
                    });
                    hilited.push(polyline);
                    break;
                }
            }
        }
        hilite_obj = {};
    }
}
/**
 * Undo any previous track highlighting
 */
function restoreTracks() {
    for (let n = 0; n < hilited.length; n++) {
        hilited[n].setOptions({
            strokeOpacity: 0.60,
            strokeWeight: 3,
            zIndex: 1
        });
    }
    return;
}
// /////////////////////////  END TRACK DRAWING  ///////////////////////////
/**
 * List of referenced comments from initMap()
 */
// //////////////////////// PAN AND ZOOM HANDLERS ///////////////////////////////
/**
 * NOTE: Loading the map on page load/reload causes an initial center_change AND
 * zoom_change event [with or without the markerclusterer.js and/or kml overlay
 * (NM Boundary on map)]; The 'center_change' occurs first. All map event trigger
 * code in this script has been arranged to call setCenter() before setZoom().
 * The 'first_load' condition invokes a simplified 'idle' listener
 */
/**
 * PANNING: a 'center_change' event will obviously occur, so a variable called
 * 'panning' is set to prevent the 'center_change' listener from repeatedly
 * responding as the pan progresses.
 */
/**
 * Lastly, the setIdleListener function has an argument to indicate the event
 * invoking the function, but only the 'pan' event requires it. It was originally
 * used to understand event synchronization.
 */
