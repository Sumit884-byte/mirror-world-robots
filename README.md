# Mirror World Robots

[![Mirror World Robots title art: a giant robot beside a red bridge. Click to watch the demo.](docs/images/cover.jpg)](https://youtu.be/26EljI8QODM)

Build a robot, then drop it into any real place on a mirrored, empty copy of the Earth.

**Play it:** https://mirror-world-robots.vercel.app (mirror: https://mirror-world-robots.netlify.app)

**Watch the demo (1 minute):** https://youtu.be/26EljI8QODM

It runs in the browser on computers, tablets and phones. There is nothing to install and no account.

## Screenshots

All of these are from the game itself.

<table>
  <tr>
    <td width="50%"><img src="docs/images/golden-gate.jpg" alt="A giant robot running across the Golden Gate Bridge"><br>Running across the Golden Gate Bridge</td>
    <td width="50%"><img src="docs/images/builder.jpg" alt="The robot builder with a choice of heads and a Pilot it button"><br>Building a giant from parts</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/taj-mahal.jpg" alt="The Taj Mahal beside the river in Agra"><br>Taj Mahal, Agra</td>
    <td width="50%"><img src="docs/images/colosseum.jpg" alt="A giant robot standing in front of the Colosseum"><br>Colosseum, Rome</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/tower-bridge.jpg" alt="A giant robot walking over Tower Bridge"><br>Walking over Tower Bridge, London</td>
    <td width="50%"><img src="docs/images/falling-tower.jpg" alt="A tower block tipping over while a robot watches"><br>A tower falling in the City of London</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/images/layers.jpg" alt="Brooklyn Bridge with bridges in orange, water in blue and parks in green"><br>Layers switched on at Brooklyn Bridge</td>
    <td width="50%"><img src="docs/images/lab.jpg" alt="A small four-wheeled robot on a street"><br>A small robot built in the lab</td>
  </tr>
</table>

## What you can do

- **Giants:** pick a head, body, arms and legs, then walk, fly, punch and fire your way through a real city. Towers topple, and the rubble clears itself after a few seconds.
- **Explore, Game or Fight:** Explore is the default, with no clock and a rocket that never runs out. Game is a race: reach beacons for more time, grab energy cells to refill the rocket, and fell buildings for points. In Fight, a rival robot hunts you through the city, and each one you beat is followed by a stronger one. Your best results are kept in the browser.
- **Lab:** build a small wheeled or six-legged robot and test it with MuJoCo, the physics engine used in robotics research. Motor torque, power, tilt and wheel slip are shown live.
- **The whole Earth:** search an address, a landmark, coordinates or a map link and land on that exact spot. Streets, buildings, hills, water and railways come from open map data.
- **Bridges:** each deck runs at a sensible height, and you can walk or drive over it. Suspension, cable-stayed, cantilever, arch and stone bridges are built from their known type and measurements.
- **Layers:** switch on bridges, railways, water, parks, piers and more, in the world and on the street map.

## How a place gets its real look

The first time you open a place, a small vision model (TinyCLIP) runs in your browser. It reads street photos to choose wall, roof and window styles, and compares landmark models with photos before one is used. Ready-made models come first: [Offlined Landmarks 3D](https://github.com/Aruvaro-Chulvi/OfflinedLandmarks3D), matched by Wikidata number, and the [3D Model Repository](https://3dmr.eu), matched by name and position. If neither has the landmark, the AI looks on Sketchfab/Objaverse, and if that fails it builds a shape itself. Each one is scaled, turned and placed using the map. Results are saved in your browser, so the work happens once per place.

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
| `src/game.js` | Game mode: clock, beacons, energy cells and score |
| `src/fight.js` | Fight mode: the rival robot, its AI and the damage |
| `src/earth.js` | Loads map tiles, elevation and place search |
| `src/city.js` | Builds the streets, buildings, terrain and collisions |
| `src/bridges.js`, `src/spanfit.js` | Builds bridges and fits real bridge models onto the crossing |
| `src/models.js`, `src/fit.js` | Finds landmark models and lines them up with the map |
| `src/forms.js` | Builds landmarks that have no model: domes, spires, towers, forts, arches, stadiums |
| `src/eye.js`, `src/look.js` | Reads photos with the vision model |
| `src/lab.js`, `src/lab-physics.js` | Lab robots on MuJoCo |
| `src/layers.js` | Layers panel |
| `tools/` | Scripts used to prepare the bundled data |

## Known limits

- Detail depends on how well a place is mapped. Remote places are generated from elevation and satellite colour.
- Ready-made models cover about 50 of the 212 listed places so far, and more appear as those open collections grow. For others, the AI reads the kind of building from its photo and builds that kind of shape at the size the map gives, so they are the right type but not exact copies. Natural landmarks such as waterfalls and rocks are not built yet.
- Places outside the 212 bundled ones need an internet connection.

## Licence

The code is under the [MIT License](LICENSE). Map data, models, photos and libraries keep their own licences, listed in [CREDITS.txt](CREDITS.txt). Map data © OpenStreetMap contributors, ODbL.
