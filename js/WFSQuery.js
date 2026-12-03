export const SDA_URL = "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest";

// GET SOIL TEXT DATA VIA MUKEY ---------------------------------------------------------------------------------

export async function FetchSoilWFS(mukey) {
    const sql = `
        SELECT
            c.mukey,
            c.cokey,
            t.recdate,
            c.compname,
            c.comppct_r,
            h.hzname,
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
                 LEFT JOIN chtext AS t
                           ON h.chkey = t.chkey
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



// CONVERT TABLE TO OBJECT DATA ---------------------------------------------------------------------------------

export function tableToObjects(table) {
    if (!table || table.length === 0) {
        return [];
    }

    const headers = table[0];

    return table.slice(1).map(row => {
        const object = {};

        headers.forEach((header, index) => {
            object[header] = row[index];
        });

        return object;
    });
}

