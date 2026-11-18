<?php
/**
 * This is the home page for the ktesa site when not being viewed by a mobile
 * device. It consists of a google map with markers indicating hike locations,
 * and a side table showing all the hikes in the viewing area, along with some
 * links, info, and a thumbnail for each hike in the side table.
 * NOTE: Due to googles ever-changing API, check 'Settings.php' to ensure the
 * appropriate script tag.
 * OLD CODE: Previous versions of offline maps relied on service workers, which
 * may still be functioning and disrupt page load and execution. The HTML <head>
 * tag now contains one-time execution code to unregister any service workers.
 * PHP Version 8.3.9
 * 
 * @package Ktesa
 * @author  Ken Cowles <krcowle29@gmail.com>
 * @license No license to date
 */
session_start();

require "../php/global_boot.php";
require "autoComplHikes.php";
require_once "../accounts/getLogin.php";
// find level at which pictures directory resides
$current = getcwd();
$startDir = $current;
$ups = 0;
$rels = '';
while (!in_array('pictures', scandir($current))) {
    chdir('..');
    $current = getcwd();
    $ups++;
    $rels .= '../';  // used in passing info to javascript, below
    if ($ups > 5) { 
        throw new Exception("Can't find pictures directory!");
    }
}
chdir($startDir);

$startup = "not_member";
// If visitor is a member, check to see if the userid is in MEMBER_PREFS:
// insert defaults if not; then read value of 'app' field
if (isset($_SESSION['userid'])) {
    $member = $_SESSION['userid'];
    $appExists = "INSERT IGNORE INTO `MEMBER_PREFS` (userid, wpt_format) " .
    "VALUES (?,?);";
    $existsQuery = $pdo->prepare($appExists);
    $existsQuery->execute([$member, 'deg']);
    // retrieve the current value of 'app': may be NULL
    $appRequest = "SELECT `app` FROM `MEMBER_PREFS` WHERE `userid`=?";
    $appQuery = $pdo->prepare($appRequest);
    $appQuery->execute([$member]);
    $appField = $appQuery->fetch(PDO::FETCH_ASSOC);
    // if not NULL, will be 'noshow', 'ios', or 'android'
    $startup = $appField['app'] ?? 'show';
}
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <title>New Mexico Hikes</title> 
    <meta charset="utf-8">
    <meta name="description"
        content="Listing of hikes the authors have undertaken in New Mexico" />
    <meta name="author" content="Tom Sandberg and Ken Cowles" />
    <meta name="robots" content="nofollow" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script>
        // process skipped if localStorage item already exists...
        if (localStorage.getItem('swPurged') === null) {
            // Helper function to fetch and delete all Cache Storage keys
            function clearAllCaches() {
                if ('caches' in window) {
                    return caches.keys()
                    .then(cacheNames => {
                        return Promise.all(
                            cacheNames.map(cacheName => {
                            //console.log(`Deleting cache: ${cacheName}`);
                            return caches.delete(cacheName);
                            })
                        );
                    });
                } else {
                    // Fallback if caches API isn't supported
                    return Promise.resolve();
                }
            }
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.getRegistrations()
                .then(function(registrations) {  
                    if (registrations.length > 0) {            
                        // 1. Create an array of service worker
                        //    unregistration promises
                        const unregisterPromises
                            = registrations.map(reg => reg.unregister());
                        // 2. Wait for service workers unregistered & caches deleted
                        Promise.all([...unregisterPromises, clearAllCaches()])
                        .then(() => {
                            localStorage.setItem('swPurged', 'true');
                            window.location.reload();
                        }); 
                    } else {
                        // No service workers found, but clear caches in case...
                        clearAllCaches().then(() => {
                            localStorage.setItem('swPurged', 'true');
                        });
                    }
                }).catch(err => {
                    console.error('Error during purge:', err);
                    // Fallback setting to prevent infinite redirect loops on error
                    localStorage.setItem('swPurged', 'true'); 
                });
            } else {
                localStorage.setItem('swPurged', 'true');
            }
        }
    </script>
    <link href="../styles/bootstrap.min.css" rel="stylesheet" />
    <link href="../styles/home.css" rel="stylesheet" />    
    <link href="../styles/jquery-ui.min.css" rel="stylesheet" />
    <?php require "../pages/favicon.html"; ?>
    <script src="../scripts/jquery.js"></script>
    <script src="../scripts/jquery-ui.min.js"></script>

</head>

<body>
<!-- body tag must be read prior to invoking bootstrap.js -->
<script src="../scripts/popper.min.js"></script>
<script src="../scripts/bootstrap.min.js"></script>
<?php require "ktesaPanel.php"; ?>
<p id="trail">Find Your Hike!</p>
<p id="active" style="display:none;">Home</p>
<p id="appMode" style="display:none;"><?=$appMode;?></p>
<p id="startup_modal" style="display:none;"><?=$startup;?></p>

<div id="map"></div>

<div id="adjustWidth" class="custom"></div>
<div id="sideTable"></div>

<img id="geoCtrl" src="../images/geoloc.png" alt="Geolocation symbol" />

<div class="ui-widget">
    <style type="text/css">
        ul.ui-widget {
            width: 300px;
            clear: both;
        }
    </style>
    <input id="search" class="search" placeholder="Search for a Hike" />
    <span id="clear">X</span>
</div>
 
<button id="advantages" type="button" class="btn btn-success">
    Why not AllTrails?</button>

<?php
require "../php/mapJsData.php";
require "getFavorites.php";
?>
<div id="alltrails" class="modal" tabindex="-1">
    <div class="modal-dialog modal-lg">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Why Not Use AllTrails?</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal"
                    aria-label="Close"></button>
            </div>
            <div class="modal-body">
                AllTrails is a great app developed by a great team of designers. Why
                would anyone (in New Mexico) therefore, choose to use this app
                instead? While the authors (just two of us) cannot and are not
                competing with AllTrails, there are a few pluses to using this site:
                <ol id="nmhikes">
                    <li>The site contains multiple New Mexico hikes not
                        listed on AllTrails</li>
                    <li>Many of our hike pages offer alternative hikes:
                        longer, shorter, or unique extensions or shortcuts to
                        existing hikes
                    </li>
                    <li>A member can add photos which will appear on the trail map at
                        the location where they were taken
                    </li>
                    <li>A member can add flags or other markers to indicate special 
                        features or points of interest, or useful information at
                        various points on the map. (These might be, for example, 
                        Waypoints from a Garmin or other device)
                    </li>
                    <li>You can edit any gpx file with the gpxEditor GUI on any page
                    </li>
                    <li>The hike page maps have many (over 50) map 'overlays'
                        available - these allow looking at the trail from aerial,
                        hybrid, relief, topographic or other views from Open Source
                        Maps, Google Maps, CalTopo maps, National Geogrpahic maps,
                        ArcGIS, USGS, etc.
                    </li>
                    <li>The 'Table Page' (menu option) allows searching, sorting, and
                        filtering of hikes a selectable distance from either a
                        location, or another hike. It also allows a user the
                        opportunity to view several user-selected hikes ("favorites")
                        on a separate page.
                    </li>
                    <li>Hike pages also list references - books, websites, blogs,
                        apps, magazine articles, on-line maps, etc.
                    </li>
                    <li>Members can obtain a free mobile app that offers
                        offline maps and allows background GPS tracking.
                    </li>
                </ol>
                These are features not found on AllTrails. The author may still use
                AllTrails for hikes not yet documented on nmhikes, and it is a
                great app, for sure. It contains useful information not provided by
                this site. Sometimes both sites can be useful when taken together.
                <p>This website was a retirement project for two engineers who like
                    to stay busy, and is limited to the authors' residence state of
                    New Mexico
                </p>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-secondary"
                    data-bs-dismiss="modal">Close</button>
            </div>
        </div>
    </div>
</div>
<script>
    // data required for map and side tables (from mapJsData.php)
    var CL = <?=$jsClusters;?>;    // cluster hikes
    var NM = <?=$jsHikes;?>;       // normal hikes
    var tracks = <?=$jsTracks;?>;
    var allHikes = <?=$jsIndx;?>;
    var locations = <?=$jsLocs;?>;
    var pages = <?=$jsPages;?>;    // page indxNo for non-hikes
    var pgnames = <?=$jsPageNames;?>;
    var favlist = <?=$favlist;?>;
    var thumb    = '<?=$rels;?>' + 'pictures/thumbs/';
    var preview  = '<?=$rels;?>' + 'pictures/previews';
    var hikeSources = <?=$jsItems;?>;
    window.newBounds = false;
</script>
<!--use the following to get the latest release: (saved as markerclusterer.min.js)
<script src="https://unpkg.com/@googlemaps/markerclusterer/dist/index.min.js">
</script>
-->
<script src="../scripts/markerclusterer.min.js"></script>
<script src="../scripts/map.js"></script>
<script src="../scripts/sideTables.js"></script>
<script src="../scripts/homepg_filter.js"></script>
<script async src="<?=GOOGLE_MAP;?>"></script>

</body>

</html