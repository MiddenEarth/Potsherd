//Starting Values
let lat = 34.2454653;
let lng = -118.5286373;
let zoomLevel = 13;

// 1. Initialize the Map & Map Selection Button
const map = L.map('map').setView([lat, lng], zoomLevel);

// Initial Map Layer: OSM
loadGoogleEarth();

export function loadGoogleEarth() {
    // Add OpenStreetMap tiles
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
}



export function loadUsdaTopo() {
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



export function RemoveAllLayers() {
    map.eachLayer(function (layer) {
        if (layer instanceof L.TileLayer) {
            map.removeLayer(layer);
        }
    });
}

//Exporting files
export {map};