//Module For displaying and creating a variable for the map
//Starting Values
let lat = 34.2454653;
let lng = -118.5286373;
let zoomLevel = 13;

// 1. Initialize the map
const map = L.map('map').setView([lat, lng], zoomLevel);

// Add OpenStreetMap tiles
const OpenStreetMap = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);


const satellite = L.tileLayer(
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    {
        attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
        maxZoom: 19
    }
);
const Soil = L.tileLayer.wms(
    "https://sdmdataaccess.sc.egov.usda.gov/Spatial2/service.ows",
    {
        layers: "MapunitPoly",
        styles: "",
        format: "image/png",
        transparent: true,
        version: "1.3.0",
        attribution: "USDA NRCS Soil Data Access"
    }
);
export const existingOverlay = L.layerGroup().addTo(map);

const baseLayers = {
    "OpenStreetMap": OpenStreetMap,
    "Satellite": satellite
};

const overlays = {
    "Soil": Soil,
    "Drawn Items":existingOverlay
};

L.control.layers(baseLayers, overlays).addTo(map);

//Exporting files
window.map = map;  //book.js can use map too with this
export {map};   //Export map for all other modules to use
