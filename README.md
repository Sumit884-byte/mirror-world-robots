# Mirror World Robots

Build a robot, then drop it into any real place on a mirrored, empty copy of the Earth.

**Play it:** https://mirror-world-robots.vercel.app (mirror: https://mirror-world-robots.netlify.app)

**Watch the demo (1 minute):** https://youtu.be/26EljI8QODM

It runs in the browser on computers, tablets and phones. There is nothing to install and no account.

## What you can do

- **Giants:** pick a head, body, arms and legs, then walk, fly, punch and fire your way through a real city. Towers topple.
- **Lab:** build a small wheeled or six-legged robot and test it with MuJoCo, the physics engine used in robotics research. Motor torque, power, tilt and wheel slip are shown live.
- **The whole Earth:** search an address, a landmark, coordinates or a map link and land on that exact spot. Streets, buildings, hills, water and railways come from open map data.
- **Bridges:** each deck runs at a sensible height, and you can walk or drive over it. Suspension, cable-stayed, cantilever, arch and stone bridges are built from their known type and measurements.
- **Layers:** switch on bridges, railways, water, parks, piers and more, in the world and on the street map.

## How a place gets its real look

The first time you open a place, a small vision model (TinyCLIP) runs in your browser. It reads street photos to choose wall, roof and window styles, and compares landmark models with photos before one is used. Open 3D models come from the 3D Model Repository and Sketchfab/Objaverse. Each one is scaled, turned and placed using the map. Results are saved in your browser, so the work happens once per place.

## Run it yourself

There is no build step. Serve the folder and open it:

```bash
python3 -m http.server 4173
```

Then go to http://localhost:4173.

## Code map

| File | What it does |
| --- | --- |
| `src/main.js` | Game loop, controls, screens |
| `src/earth.js` | Loads map tiles, elevation and place search |
| `src/city.js` | Builds the streets, buildings, terrain and collisions |
| `src/bridges.js`, `src/spanfit.js` | Builds bridges and fits real bridge models onto the crossing |
| `src/models.js`, `src/fit.js` | Finds landmark models and lines them up with the map |
| `src/eye.js`, `src/look.js` | Reads photos with the vision model |
| `src/lab.js`, `src/lab-physics.js` | Lab robots on MuJoCo |
| `src/layers.js` | Layers panel |
| `tools/` | Scripts used to prepare the bundled data |

## Known limits

- Detail depends on how well a place is mapped. Remote places are generated from elevation and satellite colour.
- Real models exist for some landmarks only. The rest are built from map data.
- Places outside the 212 bundled ones need an internet connection.

## Licence

The code is under the [MIT License](LICENSE). Map data, models, photos and libraries keep their own licences, listed in [CREDITS.txt](CREDITS.txt). Map data © OpenStreetMap contributors, ODbL.
