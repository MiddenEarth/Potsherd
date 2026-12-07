


// FETCH SOIL WMS VIA MUKEY -----------------------------------------------------------------------------------------
import {MakeSoilMapUnits} from "./draw.js";
import {FetchSoilWFS} from "./WFSQuery.js";

import {map} from "./map.js";
const soilReports = [];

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
        // Need Try-Catch in case getSoilData fails, QuerySoilByMukey() still works.
        try {

            // Gets Soil Data
            await MakeSoilMapUnits();

            // Queries Soil Text Data


            for (const mukey of mukeys) {
                try {
                    const report = await FetchSoilWFS(mukey);

                    soilReports.push(report);

                    console.log(
                        "Report loaded for MUKEY:",
                        mukey,
                        report
                    );
                } catch (error) {
                    console.error(
                        `Failed to load MUKEY ${mukey}:`,
                        error
                    );
                }
            }
            displaySoilList(soilReports);

        } catch (error) { console.log("Soil-data operation failed:", error); }
}


// EXTRACT MUKEY ----------------------------------------------------------------------------------------------------

export function ExtractMukey(data) {

    const mukeys = data.features.map(feature =>
        String(feature.properties.mukey)
    );

    console.log("MUKEYS", mukeys);

    return mukeys;
}


function displayComponent(cokey) {
    const componentDetails =
        document.getElementById("componentDetails");

    const rows = allSoilRows.filter(function(row) {
        return row.cokey === cokey;
    });

    const component = rows[0];

    componentDetails.innerHTML = `
        <h2>${component.compname}</h2>

        <p>
            <strong>MUKEY:</strong> ${component.mukey}<br>
            <strong>COKEY:</strong> ${component.cokey}<br>
            <strong>Percent:</strong> ${component.comppct_r}%
        </p>

        <h3>Soil Horizons</h3>

        ${rows.map(function(row) {
        return `
                <div class="horizon">
                    <h4>${row.hzname}</h4>
                    <p>
                        Depth: ${row.hzdept_r}–${row.hzdepb_r} cm<br>
                        Organic matter: ${row.om_r ?? "No data"}%<br>
                        pH: ${row.ph1to1h2o_r ?? "No data"}<br>
                        Sand: ${row.sandtotal_r ?? "No data"}%<br>
                        Silt: ${row.silttotal_r ?? "No data"}%<br>
                        Clay: ${row.claytotal_r ?? "No data"}%
                    </p>
                </div>
            `;
    }).join("")}
    `;
}

function displaySoilList(reports) {
    const soilList =
        document.getElementById("soilList");

    soilList.innerHTML = `
        <h2>Soil Map Units</h2>
    `;

    reports.forEach(function(report) {
        const mapUnit = report.mapUnit;
        const components = report.components || [];

        const mukeySection =
            document.createElement("div");

        const mukeyButton =
            document.createElement("button");

        mukeyButton.textContent =
            `${mapUnit.mukey} - ${mapUnit.muname || "Unknown map unit"}`;

        const cokeyList =
            document.createElement("div");

        cokeyList.style.display = "none";

        components.forEach(function(component) {
            const cokeyButton =
                document.createElement("button");

            cokeyButton.className = "cokey-button";

            cokeyButton.innerHTML = `
                ${component.compname || "Unknown component"}
                -
                ${component.comppct_r ?? "Not reported"}%
            `;

            cokeyButton.addEventListener(
                "click",
                function() {
                    displayComponentDetails(
                        mapUnit,
                        component
                    );
                }
            );

            cokeyList.appendChild(cokeyButton);
        });

        mukeyButton.addEventListener(
            "click",
            function() {
                cokeyList.style.display =
                    cokeyList.style.display === "none"
                        ? "block"
                        : "none";
            }
        );

        mukeySection.appendChild(mukeyButton);
        mukeySection.appendChild(cokeyList);

        soilList.appendChild(mukeySection);
    });
}

function displayComponentDetails(
    mapUnit,
    component
) {
    const soilDetails =
        document.getElementById("soilDetails");

    const horizons =
        component.horizons || [];

    soilDetails.innerHTML = `
        <h2>
            ${component.compname || "Unknown component"}
        </h2>

        <h3>Map Unit</h3>

        <p>
            <strong>MUKEY:</strong>
            ${mapUnit.mukey}
        </p>

        <p>
            <strong>Map unit name:</strong>
            ${mapUnit.muname || "Not reported"}
        </p>

        <p>
            <strong>Map symbol:</strong>
            ${mapUnit.musym || "Not reported"}
        </p>

        <h3>Component Information</h3>

        <p>
            <strong>COKEY:</strong>
            ${component.cokey}
        </p>

        <p>
            <strong>Percent of map unit:</strong>
            ${component.comppct_r ?? "Not reported"}%
        </p>

        <p>
            <strong>Major component:</strong>
            ${component.majcompflag ?? "Not reported"}
        </p>

        <p>
            <strong>Drainage class:</strong>
            ${component.drainagecl ?? "Not reported"}
        </p>

        <p>
            <strong>Hydric rating:</strong>
            ${component.hydricrating ?? "Not reported"}
        </p>

        <p>
            <strong>Hydrologic group:</strong>
            ${component.hydgrp ?? "Not reported"}
        </p>

        <p>
            <strong>Runoff:</strong>
            ${component.runoff ?? "Not reported"}
        </p>

        <h3>Typical Profile</h3>

        <table border="1" cellpadding="6">
            <thead>
                <tr>
                    <th>Horizon</th>
                    <th>Depth</th>
                    <th>Organic Matter</th>
                    <th>pH</th>
                    <th>Sand</th>
                    <th>Silt</th>
                    <th>Clay</th>
                </tr>
            </thead>

            <tbody>
                ${horizons.map(function(horizon) {
        return `
                        <tr>
                            <td>
                                ${horizon.hzname ?? "Not reported"}
                            </td>

                            <td>
                                ${horizon.hzdept_r ?? "?"}
                                -
                                ${horizon.hzdepb_r ?? "?"}
                                cm
                            </td>

                            <td>
                                ${horizon.om_r ?? "Not reported"}%
                            </td>

                            <td>
                                ${horizon.ph1to1h2o_r ?? "Not reported"}
                            </td>

                            <td>
                                ${horizon.sandtotal_r ?? "Not reported"}%
                            </td>

                            <td>
                                ${horizon.silttotal_r ?? "Not reported"}%
                            </td>

                            <td>
                                ${horizon.claytotal_r ?? "Not reported"}%
                            </td>
                        </tr>
                    `;
    }).join("")}
            </tbody>
        </table>
    `;
}


function showValue(value, unit = "") {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "Not reported";
    }

    return `${value}${unit}`;
}




// EXPORTS ----------------------------------------------------------------------------------------------------------

export let mukeys = [];
