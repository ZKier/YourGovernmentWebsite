import './style.css'

// The URL on your server where CesiumJS's static files are hosted.
//window.CESIUM_BASE_URL = '/';

import { Viewer, GeoJsonDataSource, Color } from 'cesium';
import * as Cesium from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import * as sidebar from "./infopanel.js";

//let countyData = {}; // initalize dataObject
const API_BASE = import.meta.env.VITE_FLASK_API_BASE; // Actual location located in .env file
Cesium.Ion.defaultAccessToken = import.meta.env.VITE_CESIUM_ACCESS_TOKEN;


// Create a globe and remove the infobox and selection indicator
const viewer = new Cesium.Viewer('map-container', {
    infoBox: false, // removes the infobox to the side of the page.
    selectionIndicator: false, // removes the green selection indicator from cesium globe.
    terrain: Cesium.Terrain.fromWorldTerrain(),
});  

const geoJsonFiles = [
    '/data/us_nation.geojson',
    '/data/us_state_data.geojson'
];

const boundaries = [];

for (const file of geoJsonFiles) {
    console.log(`'${file}' started!`);
    
    // Pull the GeoJSON data to create a boundary.
    const boundary = await Cesium.GeoJsonDataSource.load(
    file,
    {
        stroke: Cesium.Color.RED,
        fill: Cesium.Color.TRANSPARENT,
        strokeWidth: 5,
        clampToGround: false
    }
    );
    console.log("GeoJSON data was successfully pulled!");

    // Add the GeoJSON boundary to the globe
    viewer.dataSources.add(boundary);
    const entity = boundary.entities.values[0];
    boundaries.push(boundary);
    const name = entity.name;
    console.log("GeoJSON boundary was successfully added to the globe!");

    // Add a label to the created boundary
    const label = viewer.entities.add({
        id: entity.id + "-label",
        position: Cesium.Cartesian3.fromDegrees(-98.5, 39.5), // THIS NEEDS TO BE UPDATED

        label: {
            text: name,
            font: "24px sans-serif",
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 2,

            style: Cesium.LabelStyle.FILL_AND_OUTLINE,

            // Creates a rectangular area behind the text
            showBackground: true,
            //backgroundColor: Cesium.Color.BLACK.withAlpha(0.01),
            backgroundColor: Cesium.Color.TRANSPARENT,
            backgroundPadding: new Cesium.Cartesian2(10, 6),

            verticalOrigin: Cesium.VerticalOrigin.Center,
            horizontalOrigin:Cesium.HorizontalOrigin.Center,
            disableDepthTestDistance: 15000000, // maybe i can make an if condition for if the location is visible on the screen
            //eyeOffset: new Cesium.Cartesian3(0, 0, -10000),

            distanceDisplayCondition:
                new Cesium.DistanceDisplayCondition(
                    0.0,
                    30000000.0
                )
        }
    });
    label.myBoundary = boundary; // Stash the boundary this label represents
    console.log("GeoJSON boundary label was successfully added to the globe!");

    // Adds styling during hover
    label.hoverStyle = {
        fillColor: Cesium.Color.YELLOW,
        outlineColor: Cesium.Color.RED
    };
    console.log("The inital styling for the .hoverStyle is added!");
    console.log(`'${file}' finished!`);
}



// creates a way for the .hoverStyle property to be used
const labelHoverHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

let hoveredEntity = null;

labelHoverHandler.setInputAction((movement) => {
    const picked = viewer.scene.pick(movement.endPosition);
    if (picked?.id?.label) {
        // Store the entity that the user is hovering
        hoveredEntity = picked.id;

        // Apply hover appearance
        hoveredEntity.label.fillColor = Cesium.Color.BLUE;
        hoveredEntity.label.outlineColor = Cesium.Color.WHITE;
    }

    else if (hoveredEntity) {
        // Restore previous entity
        hoveredEntity.label.fillColor = Cesium.Color.WHITE;
        hoveredEntity.label.outlineColor = Cesium.Color.BLACK;

        // Nothing is hovered anymore
        hoveredEntity = null;
    }
}, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

async function goTo(boundary0) {
    await viewer.flyTo(boundary0, {
        duration: 2.0,
        offset: new Cesium.HeadingPitchRange(
            Cesium.Math.toRadians(0), // compass direction'0 = Facing North' every +90 is a clockwise turn so E S W
            Cesium.Math.toRadians(-90), // Angle that you look at the planet, -90 is looking stright down
            0 // zoom
        ),
    });
}

// Display [Longitude / Latitude] values in the console on click.
const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
handler.setInputAction((click) => {
  const cartesian = viewer.camera.pickEllipsoid(
    click.position,
    viewer.scene.globe.ellipsoid
  );

  if (cartesian) {
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);

    const longitude = Cesium.Math.toDegrees(cartographic.longitude);
    const latitude = Cesium.Math.toDegrees(cartographic.latitude);

    console.log("Clicked location:");
    console.log("Latitude:", latitude);
    console.log("Longitude:", longitude);
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);


// So far this adds the data to the info panel
const clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

clickHandler.setInputAction((click) => {
    console.log("USER CLICKED SOMETHING!");
    const pickedObject = viewer.scene.pick(click.position);
    console.log(pickedObject);
    console.log(pickedObject.name);
    console.log(pickedObject.id.id);

    
    // Check to see if the id of the selected object ends with 
    // "-label" and postion the viewer
    if(pickedObject.id.id.endsWith("-label")) {
        console.log("this item is a label...")
        goTo(pickedObject.id.myBoundary);
    }

    if (!Cesium.defined(pickedObject)) {
        return;
    }

    const clickedEntity = pickedObject.id;
    console.log(clickedEntity.name);
    let nation_name = clickedEntity.name;

    // Check to see if the id of the selected object ends with 
    // "-label" and postion the viewer
    if(pickedObject.id.id.endsWith("-label")) {
        console.log("this item is a label...")
        goTo(pickedObject.id.myBoundary);
        nation_name = pickedObject.primitive._text;
    }
    const layer = "nation"; // i think i just want this to see if its a nation, state, county, or city
    const location = nation_name;
    updateDropdownHeader("nation", "Nation: " + nation_name);
    createDropdownContent(layer, location); // This is to add profiles to the sidebar
  
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);


// Display [Longitude / Latitude] values in the top left corner.
const coordinates = document.getElementById("coordinates");
handler.setInputAction((movement) => {
    const cartesian = viewer.camera.pickEllipsoid(
        movement.endPosition,
        viewer.scene.globe.ellipsoid
    );
    if (!cartesian) {
        coordinates.innerHTML = "Outside globe";
        return;
    }
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);

    const latitude = Cesium.Math.toDegrees(cartographic.latitude);
    const longitude = Cesium.Math.toDegrees(cartographic.longitude);

    coordinates.innerHTML =
        `Lat: ${latitude.toFixed(6)}<br>` +
        `Lon: ${longitude.toFixed(6)}`;

}, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

// Toggle the sidebar
const sidebarIcon = document.getElementById("info-panel-toggle-button");
sidebarIcon.addEventListener("click", () => {
    const wrapper = document.getElementById("info-panel-wrapper");
    wrapper.classList.toggle("closed");
});

function updateDropdownHeader(layer, content) {
    document.querySelector(`#${layer}-dropdown-bar`).innerHTML = `
        <div id="${layer}-dropdown-indicator">
            <img id="${layer}-dropdown-arrow" src="svg\\down-arrow.svg" alt="closed dropdown arrow">
        </div>
        <div class="info-panel-subheader">
            <h3>${content}</h3>
        </div>
    `;
    addHideUnhideDropdownBar(layer);
    console.log("Function: updateDropdownHeader() RAN!")
}    
// Populates the dropdown
function createDropdownContent(layer, location) {
    // Nation
    createProfiles(layer, location);
    console.log("Function: createDropdownContent() RAN!");
    // State
    //createProfile("state");
    // County
    
    // Municipality
    
}

function createPhoto(layer) {
    if (document.getElementById(`${layer}-profile-container`)) {
        document.querySelector(`#${layer}-photo-container`).insertAdjacentHTML('afterbegin', `
            <svg id="${layer}-frame-overlay" class="frame-overlay" width="50" height="50" viewBox="0 0 50 50" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <clipPath id="${layer}-frame-shape">
                        <circle cx="25" cy="25" r="25" fill="#D9D9D9"/>
                    </clipPath> 
                <defs>
            </svg>
        `);
        placePhoto(layer, "images/Georgia-Brian-Kemp-2019.jpg");
        updateName(layer);
    }
}

function placePhoto(layer, imagePath) {
    // document.querySelector(`#${layer}-photo-container`).insertAdjacentHTML('afterbegin', `
    //     <img src="images\\Georgia-Brian-Kemp-2019.jpg" alt="User Content" class="photo"></img>
    // `);
    
    const mySvg = document.getElementById(`${layer}-frame-overlay`);
    console.log(`${layer}-frame-overlay`);
    const imageString = `<image href="${imagePath}" x="0" y="0" width="50" height="50" clip-path="url(#${layer}-frame-shape)" preserveAspectRatio="xMidYMid slice" />`;
    
    mySvg.insertAdjacentHTML('beforeend', imageString);
    mySvg.insertAdjacentHTML('beforeend', `<circle cx="25" cy="25" r="24" fill="none" stroke="white" stroke-width="2"/>`);
}

function updateName(layer) {
    if (document.getElementById(`${layer}-profile-container`)) {
        document.querySelector(`#${layer}-quick-info-container`).innerHTML = `
            <div class="name-container">Brian Kemp</div>
            <div class="position-container">Governor</div>
        `;
    }
}

function createProfileText(layer) {
    document.querySelector(`#${layer}-inserted-content`).innerHTML = `
        <div class="profile-container" id="${layer}-profile-container">
            <div id="${layer}-photo-container" class="photo-container"></div>
            <div id="${layer}-quick-info-container" class="quick-info-container">
                <div class="name-container">Insert Name</div>
                <div class="position-container">Insert Position</div>
            </div>
        </div>
    `;
    return;
}

function intializeProfileText(layer, member) {
    console.log(`#${layer}-dropdown-bar`);

    let url = "";
    if (member.image_url) {
        url = member.image_url;
    } else {
        url = "https://www.google.com/url?sa=t&source=web&rct=j&url=https%3A%2F%2Fwww.geaves.com%2Fcharcoal-grey-zero&ved=0CBYQjRxqFwoTCLj_ifuarZUDFQAAAAAdAAAAABAh&opi=89978449";
    }

    document.querySelector(`#${layer}-dropdown-bar`).insertAdjacentHTML('afterend', `
        <div class="${layer}-inserted-content">
            <div class="profile-container">
                <div class="photo-container">
                    <svg class="frame-overlay" width="50" height="50" viewBox="0 0 50 50" fill="none" xmlns="http://www.w3.org/2000/svg">    
                        <defs>
                            <clipPath id="${member.id}">
                                <circle cx="25" cy="25" r="24" fill="none" stroke="white" stroke-width="2"/>
                            </clipPath> 
                        </defs>
                        <image class="profile-photo" href="${member.image_url}" x="0" y="0" width="50" height="50" clip-path="url(#${member.id})" preserveAspectRatio="xMidYMid slice" />
                        <circle cx="25" cy="25" r="24" fill="none" stroke="white" stroke-width="2"/>
                    </svg>
                </div>
                <div class="quick-info-container">
                    <div class="name-container">${member.name}</div>
                    <div class="position-container">${member.chamber}</div>
                    <div class="position-container">${member.state}</div>
                </div>
            </div>
        </div>
    `);
}


// had to use async because this function uses an await
async function createProfiles(layer, location) {
    // had to use await because this function takes time
    const jsonData = await getLayerData(layer, location); // get the nation data in this case
    
    let member = jsonData[0];

    //console.log(member.name);
    console.log(jsonData);
    console.log(jsonData.length);
    console.log(member.name);

    let i = 0;
    while (i < jsonData.length) {
        member = jsonData[i];

        createProfile(layer, member) // i must handle a null photo
        if (i < 20) { i++; } else { break } // Stops the loop early for testing
    }
}

async function getLayerData(layer, location) { 
    const route = `/${layer}_congress_members`
    const response = await fetch(`${API_BASE}${route}?nation=${location}`);
    console.log(response);
    const jsonData = await response.json();
    return jsonData;
}

function createProfile(layer, member) {
    // prevents duplication of html data
    let newDiv = document.getElementById(`${layer}-inserted-content-${member.id}`);
    if (!newDiv) { // if the new content doesn't exist do this
        intializeProfileText(layer, member); // Create dropdown values for the first time
    } else { // Do this
        //createProfileText(layer);
    }
    //createPhoto(layer);   
}

function addHideUnhideDropdownBar(layer) {
    const indicator = document.getElementById(`${layer}-dropdown-indicator`);
    indicator.addEventListener("click", () => {
        const arrow = document.getElementById(`${layer}-dropdown-arrow`);
        
        if (arrow.src.includes("svg/down-arrow.svg")) {
        arrow.src = "svg/side-arrow.svg";
        } else {
        arrow.src = "svg/down-arrow.svg";
        }
        const elements = document.querySelectorAll(`.${layer}-inserted-content`)
        elements.forEach(element => {
            element.classList.toggle("hidden");
        });
        //const element = document.getElementById(`${layer}-dropdown-bar`);
        
    });
    //const element = document.getElementById(`${layer}-dropdown-bar`);
    //element.classList.toggle("hidden");
}

// Have places get fetched when camera moves and is close to the surface
viewer.camera.moveEnd.addEventListener(() => {
    const cameraHeight =
        viewer.camera.positionCartographic.height;
    
        const rectangle = viewer.camera.computeViewRectangle();

    if (rectangle) {
        const west = Cesium.Math.toDegrees(rectangle.west);
        const south = Cesium.Math.toDegrees(rectangle.south);
        const east = Cesium.Math.toDegrees(rectangle.east);
        const north = Cesium.Math.toDegrees(rectangle.north);

        console.log("West:", west);
        console.log("South:", south);
        console.log("East:", east);
        console.log("North:", north);

        console.log("Camera height:", cameraHeight);
        if (cameraHeight < 500000) { fetchPlaces(west, south, east, north); }
        if (cameraHeight > 500000) { removePlaces(); }
    }

    
});

displayGeoJSON('/data/us_state_data.geojson');
displayGeoJSON('/data/us_nation.geojson');

async function displayGeoJSON(geoJSONFile) {
    console.log(geoJSONFile);
    //const boundaries = [];
    
    // Pull the GeoJSON data to create a boundary.
    const boundary = await Cesium.GeoJsonDataSource.load(geoJSONFile,
        {
            stroke: Cesium.Color.RED,
            fill: Cesium.Color.TRANSPARENT,
            strokeWidth: 5,
            clampToGround: false
        });
    
    console.log(boundary);
}

// Fetch the places in a given location at a certain zoom
const placesDataSource = new Cesium.GeoJsonDataSource("placeData"); // Create the places data source object
await viewer.dataSources.add(placesDataSource);
let nextEntityId = 0; // helps with id labeling
const session_geoids = new Set(); // Designed for storing unique values;

async function fetchPlaces(west, south, east, north) {
    // Call the API to get the place data in the given area
    const response = await fetch(`${API_BASE}/api/geography/place?west=${west}&south=${south}&east=${east}&north=${north}`);
    console.log(response);
    const geojson = await response.json();
    console.log(geojson);

    for (const feature of geojson.features) {feature.id = String(nextEntityId++);}

    // Creates an incoming set of geoIDs from the most recent API call
    const incoming_geoids = new Set(geojson.features.map(feature => String(feature.properties.geoid)));
    const new_geoids = new Set();

    // Create a map to contain entities and GeoIDs
    const entitiesByGeoid = new Map();

    for(const geoid of incoming_geoids) { 
        //console.log(geoid);
        if (!session_geoids.has(geoid)) {
            new_geoids.add(geoid); // new geoids to add
            session_geoids.add(geoid); // adds missing geoids to the session as well
        } 
    }
 
    for(const geoid of [...session_geoids]) { // ..unpacks the set as an iterable
        if (!incoming_geoids.has(geoid)) {
            // should delete the geoids not in this incoming session
            session_geoids.delete(geoid);
        } 
        

    }
    
    // Attempting to filter the geojson features that are returned
    geojson.features = geojson.features.filter(feature => {
        const geoid = String(feature.properties.geoid);
        return session_geoids.has(geoid);
    });
    console.log(geojson); // Still in geojson


    

    const places = await Cesium.GeoJsonDataSource.load(geojson); // Creates a new GeoJsonDataSource object and converts the GeoJson features into Cesium entities
    
    // Add place entities to the placeData dataSource
    for (const entity of places.entities.values) {
        // this line accesses the geoid from the cesium entity.
        const geoid = entity.properties.geoid.getValue(); 

        // Update the map
        if (!entitiesByGeoid.has(geoid)) { entitiesByGeoid.set(geoid, []); } // Initalizes a key and empty value
        entitiesByGeoid.get(geoid).push(entity); // adds the entity to the GeoID key
        
        // Adds place to the placeData data source if new.
        if (new_geoids.has(geoid)) { placesDataSource.entities.add(entity); }
    }
    
    for (const entity of [...placesDataSource.entities.values]) {
        const geoid = String(entity.properties.geoid.getValue());
        if (!session_geoids.has(geoid)) {
            // Removes place from the dataSource if it's not in session.
            placesDataSource.entities.remove(entity); 
            // Remove entites in the map based on GeoID if the GeoID is not in session.
            entitiesByGeoid.delete(geoid);
        }
    }



    console.log(viewer.dataSources.contains(placesDataSource));
    console.log(placesDataSource.entities.values.length);

    console.log(viewer.dataSources);
    
    
    // Iterate through the Map and create the labels
    for (const geoid of entitiesByGeoid.keys()) {
        const firstEntity = entitiesByGeoid.get(geoid)[0];
        const name = firstEntity.properties.name.getValue();
        const geoID = firstEntity.properties.geoid.getValue();
        const labelLatitude = firstEntity.properties.label_latitude.getValue();
        const labelLongitude = firstEntity.properties.label_longitude.getValue();

        // Prevent duplicate labels
        if (placesDataSource.entities.getById(geoID + "-label")) { continue; }

        // Create the label center
        const center = Cesium.Cartesian3.fromDegrees(labelLongitude, labelLatitude);
        // Add a label to the created boundary
        const label = placesDataSource.entities.add({
            id: geoID + "-label",
            position: center, // Trying to make this work
            properties: firstEntity.properties, // Should adopt the properties of the represented entity

            label: {
                text: name,
                font: "24px sans-serif",
                fillColor: Cesium.Color.WHITE,
                outlineColor: Cesium.Color.BLACK,
                outlineWidth: 2,

                style: Cesium.LabelStyle.FILL_AND_OUTLINE,

                // Creates a rectangular area behind the text
                showBackground: true,
                //backgroundColor: Cesium.Color.BLACK.withAlpha(0.01),
                backgroundColor: Cesium.Color.TRANSPARENT,
                backgroundPadding: new Cesium.Cartesian2(10, 6),
              
                verticalOrigin: Cesium.VerticalOrigin.Center,
                horizontalOrigin:Cesium.HorizontalOrigin.Center,
                disableDepthTestDistance: 15000000, // maybe i can make an if condition for if the location is visible on the screen
                //eyeOffset: new Cesium.Cartesian3(0, 0, -10000),

                distanceDisplayCondition:
                    new Cesium.DistanceDisplayCondition(
                        0.0,
                        500000.0
                    )
            }
        });
        //console.log("GeoJSON boundary label was successfully added to the globe!");

        // Adds styling during hover
        label.hoverStyle = {
            fillColor: Cesium.Color.YELLOW,
            outlineColor: Cesium.Color.RED
        };
        //console.log("The inital styling for the .hoverStyle is added!");
        //console.log(`'${file}' finished!`);
    }    

}

async function removePlaces() {
    placesDataSource.entities.removeAll();
    session_geoids.clear();
}
