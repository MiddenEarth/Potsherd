export const SDA_URL = "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest";

// GET SOIL TEXT DATA VIA MUKEY ---------------------------------------------------------------------------------

const soilReports = [];

export async function FetchSoilWFS(mukey) {
    const numericMukoy = Number(mukey);

    if (!Number.isInteger(numericMukoy)) {
        throw new Error(`Invalid MUKEY: ${mukey}`);
    }

    // Basic map-unit information
    const mapUnitSQL = `
        SELECT
            mukey,
            musym,
            muname
        FROM mapunit
        WHERE mukey = ${numericMukoy};
    `;

    // Component information
    const componentSQL = `
        SELECT
            mukey,
            cokey,
            compname,
            comppct_r,
            majcompflag,
            compkind,
            localphase,

            slope_l,
            slope_r,
            slope_h,

            drainagecl,
            hydricrating,
            hydgrp,
            runoff,

            taxclname,
            taxorder,
            taxsuborder,
            taxgrtgroup,
            taxsubgrp,
            taxtempregime

        FROM component

        WHERE mukey = ${numericMukoy}

        ORDER BY comppct_r DESC;
    `;

    // Horizon and physical-property information
    const horizonSQL = `
        SELECT
            c.mukey,
            c.cokey,
            c.compname,
            c.comppct_r,
            h.chkey,
            h.hzname,
            h.hzdept_r,
            h.hzdepb_r,
            h.hzthk_r,
            h.om_r,
            h.ph1to1h2o_r,
            h.sandtotal_r,
            h.silttotal_r,
            h.claytotal_r,
            h.siltfine_r

        FROM component AS c

        LEFT JOIN chorizon AS h
            ON c.cokey = h.cokey

        WHERE c.mukey = ${numericMukoy}

        ORDER BY
            c.comppct_r DESC,
            h.hzdept_r;
    `;

    const [
        mapUnitResult,
        componentResult,
        horizonResult
    ] = await Promise.all([
        runSDAQuery(mapUnitSQL),
        runSDAQuery(componentSQL),
        runSDAQuery(horizonSQL)
    ]);

    const mapUnitRows =
        tableToObjects(mapUnitResult);

    const componentRows =
        tableToObjects(componentResult);

    const horizonRows =
        tableToObjects(horizonResult);

    const mapUnit = mapUnitRows[0] || {
        mukey: numericMukoy,
        musym: null,
        muname: null
    };

    const components = componentRows.map(function(component) {
        const horizons = horizonRows.filter(function(horizon) {
            return horizon.cokey === component.cokey;
        });

        return {
            ...component,
            horizons: horizons
        };
    });

    return {
        mapUnit: mapUnit,

        components: components,

        majorComponents: components.filter(function(component) {
            return String(component.majcompflag)
                .toLowerCase() === "yes";
        }),

        minorComponents: components.filter(function(component) {
            return String(component.majcompflag)
                .toLowerCase() === "no";
        })
    };
}



// CONVERT TABLE TO OBJECT DATA ---------------------------------------------------------------------------------

export function tableToObjects(data) {
    const table = Array.isArray(data)
        ? data
        : data.Table || data.table || [];

    if (table.length === 0) {
        return [];
    }

    const headers = table[0];

    return table.slice(1).map(function(row) {
        return Object.fromEntries(
            headers.map(function(header, index) {
                return [header, row[index] ?? null];
            })
        );
    });
}


async function runSDAQuery(sql) {
    const response = await fetch(SDA_URL, {
        method: "POST",
        headers: {
            "Content-Type":
                "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
            query: sql,
            format: "JSON+COLUMNNAME"
        })
    });

    const responseText = await response.text();

    if (!response.ok) {
        throw new Error(
            `SDA request failed: ${response.status}\n${responseText}`
        );
    }

    return JSON.parse(responseText);
}
