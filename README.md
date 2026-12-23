<div align="center">

# Aldenur Yard

### Three houses, one courtyard, and every flat fits the building.

A website for a fictional developer. Raise the houses from bare frame to finished facade,<br>lift the whole quarter to see the car park, then walk into a furnished flat.

**[Open the site ↗](https://parenok54.github.io/aldenur-yard/)**

<a href="https://parenok54.github.io/aldenur-yard/">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/hero.jpg">
    <img src="docs/tour.webp" width="100%" alt="Three concrete frames gain brick and tiled walls, then windows. Day turns to night, lights come on, and a furnished flat slides out of the green house.">
  </picture>
</a>

</div>

## What you can do

<table>
<tr>
<td width="50%" valign="top"><img src="docs/hero.jpg" width="100%" alt="The quarter at sunset with lit windows"><br><br><strong>Build and light the quarter</strong><br>Switch between the frame, walls without windows and the finished houses. Change day to sunset or night.</td>
<td width="50%" valign="top"><img src="docs/roofs.jpg" width="100%" alt="Roof garden with a pergola, deck and lawn"><br><br><strong>Go up to the roofs</strong><br>Solar panels and ventilation, water tanks and a sun deck, or a garden for residents.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/shops.jpg" width="100%" alt="Café terrace at night under orange umbrellas"><br><br><strong>Visit the ground floor</strong><br>A market, a café with a terrace, a pharmacy and a gym, each with its own interior.</td>
<td width="50%" valign="top"><img src="docs/parking.jpg" width="100%" alt="The quarter lifted above its underground car park"><br><br><strong>Look under the yard</strong><br>The quarter rises to show 167 parking bays, columns, lift cores and the ramp from the street.</td>
</tr>
<tr>
<td width="50%" valign="top"><img src="docs/flat.jpg" width="100%" alt="A two-bedroom flat seen from above with its floor plan"><br><br><strong>Pull out a flat</strong><br>Four layouts from 25 to 124 m² slide out of the floor they belong to.</td>
<td width="50%" valign="top"><img src="docs/room.jpg" width="100%" alt="Bedroom with a balcony door and a view of the quarter"><br><br><strong>Step into a room</strong><br>Pick a room on the plan and stand inside it. The windows look out on the same quarter.</td>
</tr>
</table>

Scroll to move through the tour and drag to turn the model. The site is in English and Russian and has a layout for phones.

## Rooms that match the architecture

The plan in the panel and the 3D flat are drawn from the same file, [`flats.js`](flats.js), so they cannot drift apart. The layouts follow the building:

- windows repeat every 4 m, and room walls meet the facade only between them;
- columns stand every 8 m, on the line of a wall or a facade pier;
- stairs and lifts sit across the corridor from the flats and line up from the car park to the roof.

[`tools/check-flats.js`](tools/check-flats.js) checks all 82 pieces of furniture. It fails if two overlap, one leaves its room or blocks a door, or a wall lands on a window.

```bash
node tools/check-flats.js
```

## How it is built

| File | Role |
| --- | --- |
| [`index.html`](index.html) | Page, text in two languages, floor plans and the street elevation drawing |
| [`quarter.js`](quarter.js) | The 3D scene: houses, roofs, yard, car park, flats, light and camera |
| [`flats.js`](flats.js) | Flat layouts and furniture positions |
| [`materials.js`](materials.js) · [`tex/`](tex) | Thirteen tileable materials with relief and gloss, plus foliage |
| [`tools/textures.py`](tools/textures.py) | Generates those materials with NumPy and OpenCV |

- **Geometry** is made in code with Three.js. There are no downloaded 3D models. Repeated parts are instanced.
- **Materials** are projected in real metres, so a brick keeps its size on every wall.
- **Construction stages** use clipping planes that reveal walls and windows from the ground up.
- **Desktop** adds ambient occlusion and a soft glow. Phones skip both. If frames run slow, the site lowers its own resolution.

<details>
<summary><strong>Run it locally</strong></summary>

```bash
git clone https://github.com/parenok54/aldenur-yard.git
cd aldenur-yard
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). There is no build step. Three.js, fonts and sky maps load from a CDN, so you need an internet connection.

To regenerate the materials: `pip install numpy opencv-python`, then `python tools/textures.py`.

</details>

## How I made it

I directed an AI coding agent, Claude, which wrote the code. I set the idea and the details: a courtyard, a driveway, parking on two levels, shops on the ground floor. Then I reviewed each version and sent it back. Rooms had to match the structure, the roofs needed real equipment, the materials had to look better, and the dark overlay had to stop covering half the screen.

## Credits

[Three.js](https://github.com/mrdoob/three.js) (MIT) · [N8AO](https://github.com/N8python/n8ao) (CC0) · [postprocessing](https://github.com/pmndrs/postprocessing) (Zlib) · sky maps from [pmndrs/assets](https://github.com/pmndrs/assets) (CC0) · [Tenor Sans](https://fonts.google.com/specimen/Tenor+Sans) and [Golos Text](https://fonts.google.com/specimen/Golos+Text) (OFL)

---

<sub>Aldenur is a fictional company and this is a portfolio concept. The houses, shops and flats do not exist, and nothing is for sale.</sub>
