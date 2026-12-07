# Zombie Invasion — raid map rework ideas (15)

The current raid map is a procedurally generated hex board (radius 4, roads free,
river+bridges, fog of war, zombie-cost movement). A node-graph variant was tried
and reverted — hexes won for spatial tactics. A separate open-map RTS prototype
lives in `../zombie-rts-map/`. Fifteen ways to rework the hex map:

## Size & shape

1. **Bigger scrolling map** — radius 6–8 (91–127 hexes) with a camera you pan
   by dragging; the map no longer fits one screen, so travel feels real.
2. **Wraparound world** — the map is a torus: march off the east edge and you
   reappear on the west. Cheap to do in axial coords, big feel change.
3. **Two-level map** — a zoomed-out region map (biomes: town, forest, swamp,
   industrial) where each region is itself a small hex map you tap into.

## Terrain & movement

4. **Roads** — **implemented**: road hexes cost 0, carved from the graveyard to
   every place; everything else costs (plains/bridge 1, forest 2).
5. **Rivers + bridge hexes** — **implemented**: a river line per map, impassable
   except 2–3 bridge hexes (cost 1). Brings the battle-page bridge mechanic onto the map.
6. **Elevation** — hills (cost 2, but reveal a wider fog ring) and mountains
   (impassable). Adds vertical reading to the flat board.
7. **Hazard hexes** — cursed ground (cost ×2), swamp (cost 2, no reveal), blood
   pools (heal: +1 horde on arrival). Risk/reward tiles.

## Progression on the map

8. **Growing map** — start at radius 2 around the graveyard; conquering a place
   expands the map by one ring. The world literally grows as you win.
9. **Forward bases** — a conquered POI becomes a second graveyard: horde pops
   there too (if you buy graves? or a small trickle) and you can march from any
   base. Multi-front war.
10. **Fast travel** — conquered POIs are teleports: instant free march between
    any two conquered places via a tap. Keeps late-game travel snappy.

## Life on the map

11. **Patrols** — 1–2 defender patrols wander the map each tick (visible when
    revealed). If a patrol reaches your horde's hex: forced battle, lose
    zombies. Ambush them from behind for bonus souls.
12. **Day/night cycle** — every ~60s the map flips: night = movement costs +1
    but fog reveals less; day = patrols stronger. Timer shown in the header.
13. **Loot caches** — some revealed hexes hold souls or a free boost; scouting
    them is the side-economy (pairs with Auto scout).

## Events & modifiers

14. **Mid-run events** — meteor strike spawns a new POI mid-map; earthquake
    reshuffles a region's terrain (paths re-validated); graveyard shift swaps
    two POIs. Keeps repeat runs fresh.
15. **Run modifiers rolled at generation** — Blood Moon (zombies +50% battle
    power), Dense Fog (reveal radius 1 instead of ring), Toll Roads (all
    movement +1). Shown on the Raid tab before you march.

## Recommended first slice

- **4 (roads)** and **5 (rivers/bridges)** — pure generation tweaks, big tactical feel.
- **13 (loot caches)** — makes Auto scout pay off directly.
- **10 (fast travel)** — quality of life once maps get big.
- **1 (scrolling bigger map)** — only after fast travel exists, or travel gets tedious.
