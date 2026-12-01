// Class imports
import "./map.js"
import "./draw.js"
import "./buttons.js"

// Data Imports
import {FetchSoilWFS} from "./WFSQuery.js"
import {MakeSoilMapUnits} from "./draw.js";
import {mukeys} from "./WMSQuery.js";

const SDA_URL = "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest";

const dataSelected = document.getElementById("dataSelection");


// EVENTS -----------------------------------------------------------------------------------------------------------
document.getElementById("getSoilData")
    .addEventListener("click", async function (e) {
        e.preventDefault();
        
        // If SDA Soil Data selection box is selected, get soil WMS and soil WFS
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
        
        
});



// FUNCTIONS --------------------------------------------------------------------------------------------------------

