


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
    const soilList = document.getElementById("soilList");

    soilList.innerHTML = `
        <h2>Soil Map Units</h2>
    `;

    reports.forEach(function(report) {
        const mapUnit = report.mapUnit;
        const components = report.components || [];

        // One card per map unit
        const card = document.createElement("div");
        card.className = "mu-card";

        // Header row: symbol badge, name, arrow
        const header = document.createElement("button");
        header.type = "button";
        header.className = "mu-header";
        header.innerHTML = `
            <span class="mu-symbol">${mapUnit.musym || "?"}</span>
            <span class="mu-name">${mapUnit.muname || "Unknown map unit"}</span>
            <span class="mu-arrow">&#9656;</span>
        `;

        // Components, hidden until the header is clicked
        const list = document.createElement("div");
        list.className = "mu-components";
        list.hidden = true;

        components.forEach(function(component) {
            const pct = component.comppct_r;
            const pctText = pct != null ? pct + "%" : "\u2014";

            const row = document.createElement("button");
            row.type = "button";
            row.className = "cokey-button";
            row.innerHTML = `
                <span class="co-top">
                    <span>${component.compname || "Unknown component"}</span>
                    <span>${pctText}</span>
                </span>
                <span class="co-bar"><i style="width:${pct ?? 0}%"></i></span>
            `;

            row.addEventListener("click", function() {
                // Highlight only the component that was picked
                soilList.querySelectorAll(".cokey-button.selected").forEach(function(b) {
                    b.classList.remove("selected");
                });
                row.classList.add("selected");

                displayComponentDetails(mapUnit, component);
            });

            list.appendChild(row);
        });

        header.addEventListener("click", function() {
            list.hidden = !list.hidden;
            card.classList.toggle("open", !list.hidden);
        });

        card.appendChild(header);
        card.appendChild(list);
        soilList.appendChild(card);
    });
}

function displayComponentDetails(mapUnit, component) {
    const soilDetails = document.getElementById("soilDetails");

    // Skip empty placeholder rows (components that have no horizon data)
    const horizons = (component.horizons || []).filter(function(h) {
        return h.chkey != null;
    });

    // One label/value pair
    const fact = function(label, value) {
        return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
    };

    // Sand/silt/clay bar plus the exact numbers under it
    const texture = function(h) {
        const sand = h.sandtotal_r;
        const silt = h.silttotal_r;
        const clay = h.claytotal_r;

        if (sand == null || silt == null || clay == null) {
            return "\u2014";
        }
        return `
            <div class="tx">
                <i class="sand" style="width:${sand}%"></i>
                <i class="silt" style="width:${silt}%"></i>
                <i class="clay" style="width:${clay}%"></i>
            </div>
            <div class="tx-nums">${sand} / ${silt} / ${clay}</div>
        `;
    };

    const profile = horizons.length === 0
        ? `<p class="soil-empty">No horizon data reported.</p>`
        : `
            <table class="soil-table">
                <thead>
                    <tr>
                        <th>Horizon</th>
                        <th>Depth</th>
                        <th>OM</th>
                        <th>pH</th>
                        <th>Texture</th>
                    </tr>
                </thead>
                <tbody>
                    ${horizons.map(function(h) {
            return `
                            <tr>
                                <td>${showValue(h.hzname)}</td>
                                <td>${h.hzdept_r ?? "?"}\u2013${h.hzdepb_r ?? "?"} cm</td>
                                <td>${showValue(h.om_r, "%")}</td>
                                <td>${showValue(h.ph1to1h2o_r)}</td>
                                <td>${texture(h)}</td>
                            </tr>
                        `;
        }).join("")}
                </tbody>
            </table>
            <div class="tx-legend">
                <span class="sand">Sand</span>
                <span class="silt">Silt</span>
                <span class="clay">Clay</span>
                <span>(% sand / silt / clay)</span>
            </div>
        `;

    soilDetails.innerHTML = `
        <h2>${component.compname || "Unknown component"}</h2>

        <div class="soil-card">
            <h4>Map unit</h4>
            <dl class="soil-facts">
                ${fact("Name", showValue(mapUnit.muname))}
                ${fact("Symbol", showValue(mapUnit.musym))}
                ${fact("MUKEY", showValue(mapUnit.mukey))}
                ${fact("COKEY", showValue(component.cokey))}
            </dl>
        </div>

        <div class="soil-card">
            <h4>Component</h4>
            <dl class="soil-facts">
                ${fact("Percent of unit", showValue(component.comppct_r, "%"))}
                ${fact("Major component", showValue(component.majcompflag))}
                ${fact("Drainage", showValue(component.drainagecl))}
                ${fact("Hydric rating", showValue(component.hydricrating))}
                ${fact("Hydrologic group", showValue(component.hydgrp))}
                ${fact("Runoff", showValue(component.runoff))}
            </dl>
        </div>

        <div class="soil-card">
            <h4>Typical profile</h4>
            ${profile}
        </div>
    `;
}

function showValue(value, unit = "") {
    if (value === null || value === undefined || value === "") {
        return "\u2014";   // a dash for missing values
    }
    return `${value}${unit}`;
}


/*function showValue(value, unit = "") {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "Not reported";
    }

    return `${value}${unit}`;
}*/




// EXPORTS ----------------------------------------------------------------------------------------------------------

export let mukeys = [];
