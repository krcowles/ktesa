/// <reference path="./map.d.ts" />
declare var infoWin_zoom: boolean;
declare var hikeSources: JQueryUI.AutocompleteOptions;
declare var locaters: MarkerIds;
declare var infoHeight: number;  // mapOnly.php
interface Window {
    navht: number;  // mapOnly.js
}
interface AutoItem {
    value: string;
    label: string;
}
interface HiLite {
    obj?: NM[] | NM;
    type?: string;
}
/**
 * @file This script acts on user selection in searchbar
 * 
 * @author Ken Cowles
 * 
 * @version 3.0 Modified method for deploying Latin1 charset
 * @version 4.0 Changed to enable clearing searchbar
 * @version 5.0 Addressed map layout issues
 */

var hilite_obj: HiLite;
// Clear searchbar contents when user clicks on the "X"
$('#clear').on('click', function () {
    $('#search').val("");
    var searchbox = document.getElementById('search') as HTMLInputElement;
    searchbox.focus();
});
 // Autocomplete search bar (jQueryUI):
 $("#search").autocomplete({
    source: hikeSources,
    minLength: 2
 });
 $("#search").on("autocompleteselect", function(event, ui) {
    event.preventDefault();
    var entry = ui.item.value;
    $(this).val(entry);
    popupHikeName(entry);
 });

/**
 * This function [coupled with infoWin()] 'clicks' the infoWin
 * for the corresponding hike
 */
function popupHikeName(hikename: string) {
    var found = false;
    if (pgnames.includes(hikename)) { // These are 'Cluster Pages', not hikes
            let indx = pgnames.indexOf(hikename);
            hilite_obj = {obj: CL[indx].hikes, type: 'cl'};
            infoWin(CL[indx].group, CL[indx].loc);
            found = true;
    } else {
        for (let i=0; i<CL.length; i++) {
            for (let j=0; j<CL[i].hikes.length; j++) {
                if (CL[i].hikes[j].name == hikename) {
                    hilite_obj = {obj: CL[i].hikes[j], type: 'nm'};
                    infoWin(CL[i].group, CL[i].loc);
                    found = true;
                    break;
                }
            }
        }
    }
    if (!found) {
        for (let k=0; k<NM.length; k++) {
            if (NM[k].name == hikename) {
                hilite_obj = {obj: NM[k], type: 'nm'};
                infoWin(NM[k].name, NM[k].loc);
                found = true;
                break;
            }
        }
    }
    if (!found) {
        alert("This hike cannot be located in the list of hikes");
        infoWin_zoom = false;
    } 
    if (found) {
        $.when (infoSet).then( () => {
            const adjHt = $('#map').height() as number;
            const infoMargin = infoHeight + 40; // white space at top
            if (infoMargin > adjHt / 2) {
                const bounds = map.getBounds() as google.maps.LatLngBounds;
                const north = bounds.getNorthEast().lat();
                const east  = bounds.getNorthEast().lng();
                const south = bounds.getSouthWest().lat();
                const west  = bounds.getSouthWest().lng();
                const latDegPerPx = (north - south) / adjHt;
                const latAdj = (latDegPerPx * infoHeight) / 2;
                const ne = new google.maps.LatLng(north + latAdj, east);
                const sw = new google.maps.LatLng(south + latAdj, west);
                map.fitBounds(new google.maps.LatLngBounds(sw, ne));
            }
            infoSet = $.Deferred();
                });
    } 
}
/**
 * This function will click the subject hike's marker, which will pop up
 * the marker's info window (see map.js). If the marker was previously clicked,
 * then the map re-centers at the marker
 */
function infoWin(hike: string, loc: GPS_Coord) {
    // find the marker associated with the input parameters and pop up its info window
    for (let k=0; k<locaters.length; k++) {
        if (locaters[k].hikeid == hike) {
            if (locaters[k].clicked === false) {
                zoom_level = map.getZoom() as number;
                // clicking will set (prototype) marker.clicked = true
                locaters[k].open?.();
            } else {
                map.setCenter(loc);
            }
            break;
        }
    }
    return;
}
