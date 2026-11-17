let lat = 34.2454653;
let lng = -118.5286373;
let zoomLevel = 13;

// Create the map
const map = L.map('map').setView([lat, lng], zoomLevel);

// Add OpenStreetMap tiles
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);


// Turf.js
const drawItems = new L.FeatureGroup();
map.addLayer(drawItems);

// Controls
const drawControl = new L.Control.Draw({
    edit: { featureGroup: drawItems},
    draw: {
        polyline: true,
        polygon: true,
        circle: true,
        rectangle: true,
        marker: true,
        circleMarker: false,
    }
});

map.addControl(drawControl);

const ssurgoUrl =
    "https://sdmdataaccess.sc.egov.usda.gov/Spatial2/service.ows";

let soilLayer = null;

// Create a Turf polygon from a Leaflet circle
// and use it to clip the SSURGO WMS.
function bindSoilWmsToCircle(circleLayer) {
    // Remove the previous soil layer
    if (soilLayer !== null) {
        soilLayer.removeFrom(map);
        soilLayer = null;
    }

    const center = circleLayer.getLatLng();
    const radius = circleLayer.getRadius();

    // Turf uses [longitude, latitude].
    // Leaflet uses [latitude, longitude].
    const turfCircle = turf.circle(
        [center.lng, center.lat],
        radius,
        {
            units: "meters",
            steps: 128
        }
    );

    // Convert Turf coordinates to Leaflet coordinates
    const boundary = turfCircle.geometry.coordinates[0].map(
        ([longitude, latitude]) => [latitude, longitude]
    );

    // Create the clipped SSURGO WMS
    soilLayer = L.tileLayer.wms.clipped(
        ssurgoUrl,
        {
            layers: "MapunitPoly",
            styles: "",
            format: "image/png",
            transparent: true,
            version: "1.3.0",
            attribution: "USDA NRCS Soil Data Access"
        },
        boundary
    ).addTo(map);

    soilLayer.on("tileerror", function (event) {
        console.error("USDA soil tile error:", event);
    });

    // Display the generated GeoJSON in the browser console
    console.log("SSURGO WMS boundary GeoJSON:", turfCircle);
}


// Handle Leaflet.Draw events
map.on(L.Draw.Event.CREATED, function(e) {
    const layer = e.layer;

    // Store the drawn layer
    drawItems.addLayer(layer);

    // Convert the drawn layer to GeoJSON
    const geojson = layer.toGeoJSON();

    let result = "";

    // Measure lines
    // if (geojson.geometry.type == "LineString") {
    //     const length = turf.length(
    //         geojson,
    //         { units: "kilometers" }
    //     );
    //
    //     result = `Distance: ${length.toFixed(2)} km`;
    // }
    //
    // // Calculate polygon area
    // if (geojson.geometry.type == "Polygon") {
    //     const area = turf.area(geojson);
    //     const hectares = area / 10000;
    //
    //     result = `Area: ${hectares.toFixed(2)} ha`;
    // }

    // If the drawn layer is a circle,
    // bind the SSURGO WMS to it
    if (layer instanceof L.Circle) {
        bindSoilWmsToCircle(layer);

        result =
            `Circle radius: ${layer.getRadius().toFixed(2)} meters`;
    }

    // Display the result in a popup
    layer.bindPopup(result).openPopup();
});


// Create marker
let marker = L.marker([lat, lng]).addTo(map);

marker.bindPopup('Current location').openPopup();


// Get HTML elements
const latitudeInput = document.getElementById('latitude');
const longitudeInput = document.getElementById('longitude');

latitudeInput.value = 34.2454653;
longitudeInput.value = -118.5286373;

const submitButton = document.getElementById('submit-button');
const convertButton = document.getElementById('convert-button');

const output_easting = document.getElementById('easting');
const output_northing = document.getElementById('northing');
const output_zone = document.getElementById('zone');

const buffer_input = document.getElementById('buffer');
const make_circle = document.getElementById('circle-button');

const addButton = document.getElementById('add-list');
const makePolygonButton = document.getElementById('make-list');
const clearPolygonButton = document.getElementById('clear-list');
const copyToClipboardButton = document.getElementById('copy-list');

const importButton = document.getElementById('import-list');
const importInput = document.getElementById('import-input');


// Circle maker
let circle = null;


// Polygon maker
let polygonList = [];
let markerList = [];
let polygon = null;


// Add coordinates to the polygon list
function addList() {
    const latitude = parseFloat(latitudeInput.value);
    const longitude = parseFloat(longitudeInput.value);

    if (check(latitude, longitude)) {
        return;
    }

    // Coordinates are stored as [latitude, longitude]
    let cord = [latitude, longitude];

    addToPolygonList(cord);
    addToMarkerList(cord);
    addToHtmlList(cord);
}


// Add coordinates to the polygon list
function addToPolygonList(cord) {
    polygonList.push(cord);
}


// Add a marker to the map
function addToMarkerList(cord) {
    let marker = L.marker([
        cord[0],
        cord[1]
    ]);

    marker.addTo(map);

    let number =
        (markerList.length + 1).toString();

    marker
        .bindPopup(
            '[' + cord[0] + ',' + cord[1] + ']' + number
        )
        .openPopup();

    markerList.push(marker);
}


// Add coordinates to the HTML list
function addToHtmlList(cord) {
    let number =
        markerList.length.toString();

    const ul = document.getElementById('theList');

    const li = document.createElement('li');

    li.textContent =
        '[' + cord[0] + ',' + cord[1] + ']';

    ul.appendChild(li);

    const button = document.createElement('button');

    button.innerHTML = number;
    button.value = number;

    button.addEventListener('click', function(e) {
        e.preventDefault();

        document
            .getElementById('theList')
            .childNodes[e.target.value - 1]
            .remove();

        formatList(e.target.value - 1);
    });

    li.appendChild(button);
}


// Button event listeners
submitButton.addEventListener('click', goToLocation);

latitudeInput.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        goToLocation();
    }
});

longitudeInput.addEventListener('keydown', function(event) {
    if (event.key === 'Enter') {
        goToLocation();
    }
});

convertButton.addEventListener('click', convert);
make_circle.addEventListener('click', makeCircle);
addButton.addEventListener('click', addList);
makePolygonButton.addEventListener('click', makePolygon);
clearPolygonButton.addEventListener('click', clearList);
importButton.addEventListener('click', importCords);
copyToClipboardButton.addEventListener('click', copyToClipboard);


// Convert latitude and longitude to UTM
function convert() {
    let latitude = parseFloat(latitudeInput.value);

    const list = [
        "C", "D", "E", "F", "G", "H",
        "J", "K", "L", "M", "N", "P",
        "Q", "R", "S", "T", "U", "V",
        "W", "X"
    ];

    let calc = Math.floor(latitude / 8) + 10;
    let zone_letter = "";

    if (calc < 0 || calc > 19) {
        zone_letter = "Z";
    } else {
        zone_letter = list[Math.floor(latitude / 8) + 10];
    }

    // Special case for latitude between 72 and 84
    if (latitude <= 84 && latitude >= 72) {
        zone_letter = list[19];
    }

    let longitude = parseFloat(longitudeInput.value);

    let south_hemisphere = false;

    if (latitude < 0) {
        south_hemisphere = true;
    }

    const z = Math.floor((longitude + 180) / 6) + 1;

    let central_meridian = 6 * z - 183;

    // Convert to radians
    latitude =
        latitude * Math.PI / 180.0;

    longitude =
        longitude * Math.PI / 180.0;

    central_meridian =
        central_meridian * Math.PI / 180.0;

    // WGS84 values
    let a = 6378137.0;
    let e_squared = 0.00669438;

    let N =
        a /
        Math.sqrt(
            1.0 -
            (
                e_squared *
                Math.sin(latitude) *
                Math.sin(latitude)
            )
        );

    let T =
        Math.tan(latitude) *
        Math.tan(latitude);

    let e_primed_squared =
        e_squared / (1.0 - e_squared);

    let C =
        e_primed_squared *
        (
            Math.cos(latitude) *
            Math.cos(latitude)
        );

    let A =
        Math.cos(latitude) *
        (longitude - central_meridian);

    let A0 =
        1 -
        (e_squared / 4.0) -
        (
            3.0 *
            e_squared *
            e_squared /
            64.0
        ) -
        (
            5.0 *
            e_squared *
            e_squared *
            e_squared /
            256.0
        );

    let A2 =
        (
            3.0 * e_squared / 8.0
        ) +
        (
            3.0 *
            e_squared *
            e_squared /
            32.0
        ) +
        (
            45.0 *
            e_squared *
            e_squared *
            e_squared /
            1024.0
        );

    let A4 =
        (
            15.0 *
            e_squared *
            e_squared /
            256.0
        ) +
        (
            45.0 *
            e_squared *
            e_squared *
            e_squared /
            1024.0
        );

    let A6 =
        35.0 *
        e_squared *
        e_squared *
        e_squared /
        3072.0;

    let Meridional_arc =
        a *
        (
            (A0 * latitude) -
            (A2 * Math.sin(2.0 * latitude)) +
            (A4 * Math.sin(4.0 * latitude)) -
            (A6 * Math.sin(6.0 * latitude))
        );

    let k0 = 0.9996;

    let easting =
        500000.0 +
        (
            k0 *
            N *
            (
                A +
                (
                    (
                        1.0 - T + C
                    ) *
                    A * A * A /
                    6.0
                ) +
                (
                    (
                        5.0 -
                        (18.0 * T) +
                        (T * T) +
                        (72.0 * C) -
                        (58.0 * e_primed_squared)
                    ) *
                    A * A * A * A * A /
                    120.0
                )
            )
        );

    let northing =
        k0 *
        (
            Meridional_arc +
            N *
            Math.tan(latitude) *
            (
                (
                    A * A
                ) / 2.0 +
                (
                    (
                        5.0 -
                        T +
                        (9.0 * C) +
                        (4.0 * C * C)
                    ) *
                    A * A * A * A /
                    24.0
                ) +
                (
                    (
                        61.0 -
                        (58.0 * T) +
                        (T * T) +
                        (600.0 * C) -
                        (330.0 * e_primed_squared)
                    ) *
                    A * A * A * A * A * A /
                    720.0
                )
            )
        );

    if (south_hemisphere) {
        northing = northing + 10000000;
    }

    output_easting.value = easting;
    output_northing.value = northing;
    output_zone.value = z + zone_letter;
}


// Move the map to the entered location
function goToLocation() {
    const latitude = parseFloat(latitudeInput.value);
    const longitude = parseFloat(longitudeInput.value);

    if (check(latitude, longitude)) {
        return;
    }

    map.setView(
        [latitude, longitude],
        15
    );

    marker.setLatLng([
        latitude,
        longitude
    ]);

    marker
        .setPopupContent(
            'Latitude: ' + latitude +
            '<br>Longitude: ' + longitude
        )
        .openPopup();
}


// Create a circle from the input fields
function makeCircle() {
    const latitude = parseFloat(latitudeInput.value);
    const longitude = parseFloat(longitudeInput.value);
    const buffer = parseFloat(buffer_input.value);

    if (isNaN(buffer)) {
        return;
    }

    if (check(latitude, longitude)) {
        return;
    }

    if (circle != null) {
        circle.removeFrom(map);
    }

    circle = L.circle(
        [latitude, longitude],
        {
            radius: buffer
        }
    );

    circle.addTo(map);

    // Bind the SSURGO WMS to this circle
    bindSoilWmsToCircle(circle);
}


// Clear map objects
function clearList() {
    if (polygon != null) {
        polygon.removeFrom(map);
        polygon = null;
    }

    if (circle != null) {
        circle.removeFrom(map);
        circle = null;
    }

    if (soilLayer !== null) {
        soilLayer.removeFrom(map);
        soilLayer = null;
    }

    polygonList = [];

    for (let i = 0; i < markerList.length; i++) {
        markerList[i].removeFrom(map);
    }

    markerList = [];

    const ul = document.getElementById('theList');
    const numberOfChildren = ul.children.length;

    for (let i = 0; i < numberOfChildren; i++) {
        const lastItem = ul.lastElementChild;
        lastItem.remove();
    }
}


// Create polygon from coordinate list
function makePolygon() {
    if (polygon != null) {
        polygon.removeFrom(map);
    }

    polygon = L.polygon(polygonList);

    polygon.addTo(map);

    map.fitBounds(polygon.getBounds());
}


// Reformat coordinate buttons after deleting an item
function formatList(number) {
    const ul = document.getElementById('theList');
    const numberOfChildren = ul.children.length;

    for (let i = number; i < numberOfChildren; i++) {
        ul.childNodes[i]
            .lastChild
            .innerHTML = (i + 1).toString();

        ul.childNodes[i]
            .lastChild
            .value = (i + 1).toString();
    }

    markerList[number].removeFrom(map);

    for (let i = number; i < markerList.length; i++) {
        markerList[i].bindPopup(i.toString());
    }

    markerList.splice(number, 1);
    polygonList.splice(number, 1);
}


// Validate latitude and longitude
function check(latitude, longitude) {
    if (isNaN(latitude) || isNaN(longitude)) {
        alert('Please enter both latitude and longitude.');
        return true;
    }

    if (latitude < -90 || latitude > 90) {
        alert('Latitude must be between -90 and 90.');
        return true;
    }

    if (longitude < -180 || longitude > 180) {
        alert('Longitude must be between -180 and 180.');
        return true;
    }

    return false;
}


// Copy polygon coordinates to the clipboard
function copyToClipboard() {
    if (polygonList.length === 0) {
        alert("nothing to copy");
        return;
    }

    let message = "";

    for (let i = 0; i < polygonList.length; i++) {
        message += "[";

        message += polygonList[i][0].toString();

        message += ", ";

        message += polygonList[i][1].toString();

        message += "]";
    }

    navigator.clipboard.writeText(message).then(() => {
        alert("Copied!");
    });
}


// Check whether a string contains one letter
function isLetter(str) {
    return str.length === 1 &&
        str.match(/[a-z]/i);
}


// Import a list of coordinates
function importCords() {
    let whole = importInput.value;

    let first = 0.0;
    let second = 0.0;

    let pointer = 0;
    let list = [];

    for (let i = 0; i < whole.length; i++) {
        if (isLetter(whole[i])) {
            alert('No Letters allowed.');
            return;
        }

        if (whole[i] === '[') {
            pointer = i + 1;
            continue;
        }

        if (whole[i] === ',') {
            first = parseFloat(
                whole.slice(pointer, i)
            );

            pointer = i + 1;
            continue;
        }

        if (whole[i] === ']') {
            second = parseFloat(
                whole.slice(pointer, i)
            );
        }

        if (first !== 0 && second !== 0) {
            let cord = [first, second];

            if (isNaN(first) || isNaN(second)) {
                return;
            }

            list.push(cord);

            first = 0;
            second = 0;
        }
    }

    for (let i = 0; i < list.length; i++) {
        let cord = list[i];

        addToPolygonList(cord);
        addToMarkerList(cord);
        addToHtmlList(cord);
    }
}