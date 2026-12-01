// IMPORTS -----------------------------------------------------------------------------------
import {map} from "./map.js"
import {FetchBboxSoilWMS} from "./WMSQuery.js";



// CONSTANTS ---------------------------------------------------------------------------------
// Feature Group to stores all user drawings
const drawnItems = new L.FeatureGroup();

// Adding a layer for the drawn items
map.addLayer(drawnItems);



// CONTROLS ----------------------------------------------------------------------------------

// drawing controls
const drawControl = new L.Control.Draw({

    draw: {
        polygon: true,
        rectangle: true,
        circle: true,
        marker: false,
        polyline: false,
        circlemarker: false
    },
    edit: {
        featureGroup: drawnItems
    }
});

//Adding the drawing controls to the map
map.addControl(drawControl);



// CREATE ------------------------------------------------------------------------------------

// After a drawing is finished:
// detects when a drawing was made
map.on(L.Draw.Event.CREATED, function(event) {
    //using id to know which to modify (linking it to drawingList)
    const id = drawingList.length;
    // Constant of the shape drawn
    const layer = event.layer;
    // Add it to the map
    drawnItems.addLayer(layer);

    //Saving the coordinates of the drawn item
    let drawing = {
        name:"",
        coordinates:[],
        radius:null,
        drawingID:id
    }

    // Checks if is circle, then makes circle geoJSON
    if (layer instanceof L.Circle) {
        const center = layer.getLatLng();
        drawing.name = "Circle";
        drawing.coordinates = [center.lng, center.lat];
        drawing.radius = layer.getRadius();
    }else {
        const geoJSON = layer.toGeoJSON();
        drawing.coordinates = geoJSON.geometry.coordinates;
    }

    // Checks if is Polygon, then makes Polygon geoJSON
    if (layer instanceof L.polygon) {
        drawing.name = "Polygon";
        drawing.radius = null;
        drawing.coordinates = layer.getLatLngs();
    }

    drawingList.push(drawing);
    layer.drawingID = id;

    // display
    layer.bindTooltip("ID: "+id,{permanent:true, direction:"center"});

    console.log("DRAWING LIST: ", drawingList);
});



// EDIT --------------------------------------------------------------------------------------

//After a drawing has been edited:
//detects when user modifies a drawing
map.on(L.Draw.Event.EDITED, function(event) {
    event.layers.eachLayer(function(layer) {
        const id = layer.drawingID;
        // Replace the existing object
        drawingList[id] = {
            coordinates: layer.toGeoJSON().geometry.coordinates,
            radius: layer instanceof L.Circle ? layer.getRadius() : null,
            drawingID: id
        };
    });
    console.log(drawingList);
});



// DELETE ------------------------------------------------------------------------------------

//After a drawing has been deleted:
//detects when user deletes a drawing
map.on(L.Draw.Event.DELETED, function(event) {
    const deletedIDs = [];
    event.layers.eachLayer(function(layer) {
        deletedIDs.push(layer.drawingID);
    })
    deletedIDs.sort((a, b) => b - a);
    //deleting
    deletedIDs.forEach(deletedID => {
        drawingList.splice(deletedID, 1);
        drawnItems.eachLayer(function(layer) {
            if(layer.drawingID>deletedID){
                layer.drawingID--;
                drawingList[layer.drawingID].drawingID=layer.drawingID;
                layer.setTooltipContent("ID: "+layer.drawingID);
            }
        })
    })
    console.log(drawingList);
});



// CREATES UNIT POLYGONS FOR MAP -------------------------------------------------------------

export async function MakeSoilMapUnits() {

    const firstDrawing = drawingList[0];

    let userArea;

    // Circle
    if (firstDrawing.radius != null) {

        userArea = turf.circle(
            firstDrawing.coordinates,
            firstDrawing.radius,
            {
                steps: 64,
                units: "meters"
            }
        );
    }

    console.log("DRAWING AREA: ", userArea);
    const bbox = turf.bbox(userArea);


    const soilData = await FetchBboxSoilWMS(bbox);

    // Stylization of Map Unit region selection
    console.log("BBOX BOUNDARIES: ", bbox);
    const soilLayer = L.geoJSON(soilData, {
        style: {
            color: "red",
            weight: 2,
            fillColor: "orange",
            fillOpacity: 0.4
        },

        // Display Mukey, Symbol, and Acres Area on Map selection (click)
        onEachFeature: (feature, layer) => {
            layer.bindPopup(`
            <b>MUKEY:</b> ${feature.properties.mukey}<br>
            <b>Symbol:</b> ${feature.properties.musym}<br>
            <b>Area:</b> ${feature.properties.muareaacres} acres
        `);
        }
    });

    soilLayer.addTo(map);

    const mapUnitInfo = soilData.features.map(feature => ({
        mukey: feature.properties.mukey,
        musym: feature.properties.musym,
        areasymbol: feature.properties.areasymbol,
        nationalmusym: feature.properties.nationalmusym,
        mupolygonkey: feature.properties.mupolygonkey,
        muareaacres: feature.properties.muareaacres
    }));

    console.log("EACH MARKED UNIT INFORMATION: ", mapUnitInfo);
    const mukeys = [
        ...new Set(soilData.features.map(
            feature => feature.properties.mukey
        ))
    ];

    const query = `
        SELECT mukey, musym, muname
        FROM mapunit
        WHERE mukey IN (${mukeys.join(",")})
    `;

    // Send request to SDA
    const response = await fetch(
        "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                query: query,
                format: "JSON"
            })
        }
    );

    const mapUnitNames = await response.json();

    console.log("MAP UNIT NAMES: ", mapUnitNames);
}

// EXPORTS -----------------------------------------------------------------------------------
export let drawingList = [];