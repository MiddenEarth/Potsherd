// Class imports
import "./map.js"
import "./draw.js"
import "./buttons.js"

// Data Imports
import {drawingList} from "./draw.js";
import {fetchMapData} from "./sda.js";
import {map} from "./map.js"

const SDA_URL = "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest";



// EVENTS -----------------------------------------------------------------------------------------------------------
document.getElementById("getSoilData")
    .addEventListener("click", async function (e) {
        e.preventDefault();

        // Need Try-Catch in case getSoilData fails, QuerySoilByMukey() still works.
        try {

            // Gets Soil Data
            await getSoilData();

            // Queries Soil Text Data
            const q = await QuerySoilTextData("456029");
            console.log('QUERY: ', q);

        } catch (error) { console.log("Soil-data operation failed:", error); }
});



// FUNCTIONS --------------------------------------------------------------------------------------------------------

// !!! Get Soil GeoJSON for Map -------------------------------------------------------------------------------------
async function getSoilData() {

    const firstDrawing = drawingList[0];

    let userArea;

    // Polygon
    // if (firstDrawing.radius = null) {
    //
    // }
    //
    // Square
    // if (firstDrawing.radius = null) {
    //
    // }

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

    console.log(userArea);
    const bbox = turf.bbox(userArea);

    const soilData = await fetchMapData(bbox);
    console.log(bbox);
    const soilLayer = L.geoJSON(soilData, {
        style: {
            color: "red",
            weight: 2,
            fillColor: "orange",
            fillOpacity: 0.4
        },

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

    console.log(mapUnitInfo);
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

    console.log("Map unit names:", mapUnitNames);
}

// !!! Get Soil Text Data ----------------------------------------------------------------------------------------
async function QuerySoilTextData(mukey) {
    const sql = `
        SELECT
            c.mukey,
            c.cokey,
            c.compname,
            c.comppct_r,
            h.hzdept_r,
            h.hzdepb_r,
            h.om_r,
            h.ph1to1h2o_r,
            h.sandtotal_r,
            h.silttotal_r,
            h.claytotal_r,
            h.siltfine_r
        FROM component AS c
        JOIN chorizon AS h
            ON c.cokey = h.cokey
        WHERE c.mukey = ${Number(mukey)}
        ORDER BY c.comppct_r DESC, h.hzdept_r;
    `;

    const response = await fetch(SDA_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
            SERVICE: "query",
            REQUEST: "query",
            QUERY: sql,
            FORMAT: "JSON+COLUMNNAME"
        })
    });

    if (!response.ok) {
        throw new Error(`SDA request failed: ${response.status}`);
    }

    return await response.json();
}