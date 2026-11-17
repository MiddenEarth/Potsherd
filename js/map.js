//Starting Values
let lat = 34.2454653;
let lng = -118.5286373;
let zoomLevel = 13;

// 1. Initialize the Map & Map Selection Button
const map = L.map('map').setView([lat, lng], zoomLevel);
const mapSelect = document.getElementById("Maps");



// Initial Map Layer: OSM
loadGoogleEarth();



mapSelect.addEventListener("change", function(event) {

    // Get the value attribute of the chosen <option>
    const selectedMap = event.target.value;

    // Logic based on the selection
    if (selectedMap === "googleEarth") {
        RemoveAllLayers();
        loadGoogleEarth();
    } else if (selectedMap === "USDATopological") {
        RemoveAllLayers();
        loadUsdaTopo();
    }
});



function loadGoogleEarth() {
    // Add OpenStreetMap tiles
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
}



function loadUsdaTopo() {
    // Add USGS topographic WMS layer
    const usgsTopo = L.tileLayer.wms(
        "https://basemap.nationalmap.gov/arcgis/services/USGSTopo/MapServer/WMSServer",
        {
            layers: "0",
            format: "image/png",
            transparent: true,
            attribution: "USGS The National Map"
        }
    ).addTo(map);
}



function RemoveAllLayers() {
    map.eachLayer(function (layer) {
        if (layer instanceof L.TileLayer) {
            map.removeLayer(layer);
        }
    });
}

//Exporting files
export {map};