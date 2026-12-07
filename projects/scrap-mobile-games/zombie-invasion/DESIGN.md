# Zombie Invasion — one-page design

Three modes, one loop: grow a horde in the graveyard, boost it in the lab, spend it on raids.
Zombie theme + mobile + 2D-friendly. Flat shapes, touch controls, no dependencies.

## Mode 1 · Graveyard (idle)

- A 3×3 grid of plots. You start with **3 unlocked slots**; every **2 conquered
  places** unlocks one more slot ("Conquer N more to unlock" on locked plots).
  Tapping a whole unlocked empty plot buys it with **souls** (currency).
- Every owned grave pops one zombie every X seconds (5s in the prototype).
- Popped zombies join your **horde** (counter in the top bar).
- Plot cost scales with each purchase so growth stays slow and satisfying.

## Mode 2 · Raid (procedural hex travel map)

- One **procedurally generated hex map** per run (seeded RNG; fresh map every
  Rise Again). Terrain: **road (free)**, plains (1 zombie), bridge (1), forest
  (2), rock and river (impassable). Each map has a river line crossed by 2–3
  bridges, and free roads are carved from the graveyard to every place.
- The horde starts at the graveyard (center hex, green glow). Tap a hex to march
  there along the cheapest path; the path cost is paid in zombies.
- **Places** (Grandma's House, Corner Store, …) are POI hexes placed in distance
  bands. Locked ones show `?`; conquered ones turn green, become free passable
  ground, and can be marched onto.
- Tap an **adjacent, unlocked** POI to target it, set the send count
  (−10, −1, +1, +10, ALL), then **Attack place** — this opens the **battle page**.

## Mode 2b · Battle page

- A 5-lane battlefield: defenders on top (defense split per lane), barricades and
  a river with bridges blocking lanes. Your army sits at the bottom.
- Allocate zombies to tasks: **Fighters** (assault power = count × teeth boosts),
  **Sappers** (each clears one barricade), **Runners** (each secures one bridge).
  Total allocation is capped at your horde.
- **Charge!**: a lane is open if clear, or its obstacle was cleared/secured.
  Win if open lanes > 0 and fighters' power > total defense: souls += reward,
  next place unlocks; losses = min(committed, defense). Defeat: all committed
  zombies are lost. **Retreat** leaves the battle untouched.
- **Auto scout** toggle: every ~1.2s the horde scouts the nearest unvisited
  **safe** hex (land, never adjacent to a defended unconquered place)
  for +1 soul. It never approaches or attacks POIs — do that manually.
- **Fog of war**: hexes start hidden (black tiles) and can't be tapped. Arriving
  on a hex reveals it and its 6 neighbors; the graveyard ring starts revealed.
  Auto scout is what pushes into the fog. Places inside fog show nothing.

## Mode 3 · Boost lab (upgrades)

- Spend **souls** on two repeatable boosts, each with a scaling cost per level.
- **Sharper Teeth** — each zombie counts as +1 more in a raid (raid power =
  sent × level multiplier), so a small horde can beat a big defense.
- **Graveyard Frenzy** — graves pop faster (5s base, −0.5s per level, 1s floor).
- Boosts apply to both other modes and never reset.

## Mode 4 · Eternal (prestige)

- **Rise Again** resets souls, horde, graves, lab levels and conquered maps, and
  awards **Brain Tokens**: `floor(sqrt(soulsEarnedThisRun / 100))`. Two-tap confirm.
- Tokens buy **permanent upgrades** that survive every reset: Ancient Teeth
  (+1 base power per zombie), Faster Rot (pop time ×0.9), Rich Afterlife
  (+50 starting souls), Free Grave (start with owned graves).
- Tokens and eternal levels are the only things that persist across resets.

## The loop

Idle in the graveyard → horde grows → boost it in the lab → march across the
procedural map and conquer places → earn souls → buy graves and boosts →
bigger, faster horde → conquer farther places. Numbers only go up in soul
count; the horde is ammunition — and road fare.

## Controls

All taps and buttons, thumb-sized. No drags needed. Works portrait on a phone.

## Art budget (2D-friendly)

CSS shapes only: tombstone = rounded rectangle, progress bar fills as the grave
ripens. Raid map is a Civ5-style hex board:
pointy-top clip-path hexes on a sea-colored panel, offset rows with no gaps,
drop-shadow black border per hex, terrain colors + a glyph per terrain
(·/♣/▲/═/≈/♦) with a legend under the map, since colors alone are ambiguous.
Dark UI chrome, green horde glow, gold target highlight.

## Prototype scope

Vanilla HTML/CSS/JS, no build step, no images. Files: `index.html`, `game.js`
in this folder. Open `index.html` in a phone browser or serve the folder.
Long-term progression (prestige reset, token upgrades, 20+ ideas):
[PROGRESSION.md](PROGRESSION.md). Raid map rework ideas (15):
[MAP_IDEAS.md](MAP_IDEAS.md).
