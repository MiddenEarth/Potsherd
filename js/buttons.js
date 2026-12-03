import * as map from "./map.js"
import * as WMS from "./WMSQuery.js"

const mapSelect = document.getElementById("Maps");
export const dataSelected = document.getElementById("dataSelection");
// CHANGE MAP BUTTON ------------------------------------------------------------------------------------------------
mapSelect.addEventListener("change", function(event) {

    // Get the value attribute of the chosen <option>
    const selectedMap = event.target.value;

    // Logic based on the selection
    if (selectedMap === "googleEarth") {
        map.RemoveAllLayers();
        map.loadGoogleEarth();
        console.log("google earth");
    } else if (selectedMap === "USDATopological") {
        map.RemoveAllLayers();
        map.loadUsdaTopo();
        console.log("USTOPO");
    }
});



// GET SOIL DATA BUTTON ---------------------------------------------------------------------------------------------
document.getElementById("getSoilData")
    .addEventListener("click", async function (e) {
        e.preventDefault();

        await WMS.GetSDASoilData();

    });



// GET ECOREGION BUTTON ---------------------------------------------------------------------------------------------

document.getElementById("getEcoregions")
    .addEventListener("click", async function (e) {
        e.preventDefault();

        WMS.DisplayEcoregions();

    });

