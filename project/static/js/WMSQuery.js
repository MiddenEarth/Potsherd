


// FETCH SOIL WMS VIA MUKEY -----------------------------------------------------------------------------------------
import {MakeSoilMapUnits} from "./draw.js";
import {FetchSoilWFS} from "./WFSQuery.js";
import {dataSelected} from "./buttons.js";
import {map} from "./map.js";

export async function FetchMukeySoilWMS(mukeys) {

    // Remove duplicate MUKEYs
    const uniqueKeys = [...new Set(mukeys)];

    // Build SQL query
    const query = `
        SELECT
            mu.mukey AS MUKEY,
            mu.musym AS MapUnitSymbol,
            mu.muname AS MapUnitName,
            c.cokey AS COKEY,
            c.compname AS ComponentName,
            c.comppct_r AS ComponentPercent,
            c.majcompflag AS MajorComponent
        FROM mapunit AS mu
        INNER JOIN component AS c
            ON mu.mukey = c.mukey
        WHERE mu.mukey IN (${uniqueKeys.join(",")})
        ORDER BY mu.mukey, c.comppct_r DESC
    `;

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

    if (!response.ok) {
        throw new Error(`SDA request failed: ${response.status}`);
    }

    return await response.json();
}



// FETCH SOIL WMS VIA BBOX ------------------------------------------------------------------------------------------

export async function FetchBboxSoilWMS(bbox) {

    // Get the map boundaries
    const [minLng, minLat, maxLng, maxLat] = bbox;

    // USDA WFS request
    const url = new URL(
        "https://sdmdataaccess.sc.egov.usda.gov/Spatial2/service.ows"
    );

    const params = {
        SERVICE: "WFS",
        VERSION: "2.0.0",
        REQUEST: "GetFeature",
        TYPENAME: "MapunitPoly",
        CRSNAME: "EPSG:4326",
        OUTPUTFORMAT: "GeoJSON",

        // EPSG:4326 uses latitude, longitude axis order here
        BBOX: `${minLat},${minLng},${maxLat},${maxLng},EPSG:4326`
    };

    Object.entries(params).forEach(([key, value]) => {
        url.searchParams.set(key, value);
    });

    try {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`FAILED TO FETCH URL: ${response.status}`);
        }

        const data = await response.json();
        console.log("SOIL POLYGON DATA RESPONSE:", data);


        mukeys = ExtractMukey(data);

        return data;

    } catch (error) {
        console.error("Failed to fetch soil polygons:", error);
    }
}


// RETRIEVE ECOREGION DATA ------------------------------------------------------------------------------------------

export function DisplayEcoregions() {
    fetch('./GeoJSON/North_America_Terrestrial_Ecoregions_Level_3.geojson')
        .then((response) => {
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return response.json();
        })
        .then((data) => {
            console.log(data);

            new L.GeoJSON(data, {
                style: function (feature) {
                    return {color: feature.properties.color};
                }
            }).bindPopup(function (layer) {
                return layer.feature.properties.description;
            }).addTo(map);


            // L.geoJSON(data).addTo(map);
        })
        .catch((error) => {
            console.error('Failed to load GeoJSON:', error);
        });
}

// RETRIEVE SDA SOIL DATA -------------------------------------------------------------------------------------------

export async function GetSDASoilData() {
    if (dataSelected.value === "sdaData") {
        // Need Try-Catch in case getSoilData fails, QuerySoilByMukey() still works.
        try {

            // Gets Soil Data
            await MakeSoilMapUnits();

            // Queries Soil Text Data
            for (const mukey of mukeys) {
                const q = await FetchSoilWFS(mukey);
                console.log('QUERY: ', q);
            }

        } catch (error) { console.log("Soil-data operation failed:", error); }
    }

    if (dataSelected.value === "ecoRegions") {

    }
}


// EXTRACT MUKEY ----------------------------------------------------------------------------------------------------

export function ExtractMukey(data) {

    const mukeys = data.features.map(feature =>
        String(feature.properties.mukey)
    );

    console.log("MUKEYS", mukeys);

    return mukeys;
}



// EXPORTS ----------------------------------------------------------------------------------------------------------

export let mukeys = [];
