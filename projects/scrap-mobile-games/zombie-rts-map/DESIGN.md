# Zombie RTS — open map prototype

Lords-Mobile-style open world: one big pannable map (no fog, no tiles), your
graveyard base in the center, interest points scattered around. RTS loop: the
base grows an **army** over time; tap a point, send a squad (10 / ½ / ALL); the
squad visibly marches and fights on arrival.

## Loop

- **Home tab**: 3×3 grave grid — tap a plot to buy it with souls; each owned
  grave pops +1 **army** every 5s (top bar).
- **Map tab**: drag to pan the 1600×1200 world.
- **Places** (Grandma's House … Moon Base) each have **defense** (fortification),
  **defenders** (kill up to their count) and **innocents** (trapped civilians).
  Win if squad size > defense: survivors march home and **half the innocents are
  converted to classic zombies** and join your army. A lost attack costs the whole
  squad and rescues no one. Soul reward on conquest.
  **Brain caches** (♦+): defense 0, instant small soul loot.
- Conquered points turn green. Multiple squads can march at once.

## Troops

- **Classic zombie** (pow 1) — popped by graves.
- **Strong zombie** (pow 3) — unlocked by the lab upgrade "Strong breed"; graves
  then pop Strong zombies instead.
- **Bomber** (pow 6) — kamikaze, no survivors. Made in the **bomb factory** on
  Home: 5 Classic + 15 souls → 1 Bomber. No training queue.
- Create-army lets you pick the troop type; the ready squad shows its icon.
- **Bigger squads march slower**: speed = 110 px/s × max(0.4, 1 − 1.5% × squad size).

## Travel & lab

- Squads show a live **ETA in seconds** under the marker (distance ÷ squad speed).
- **Lab tab**: "Search for upgrade" **sacrifices zombies from your army**
  (10 + 5 per find) and takes 8s.
  Grants a random leveled upgrade: Fleet Feet (march speed +25%), Honeyed Words
  (+10% innocents converted), Fresh Graves (pops 10% faster), Rabid Bite
  (+1 battle power per zombie).

## Controls

Drag = pan. **Vertical menu on the right**: **Create army** opens a size stepper
(−10 −1 +1 +10, capped at your army) and parks a ready squad at the graveyard;
**Select army** highlights the ready squad. **Tap a point on the map** to send the
ready squad to it. Thumb-sized, portrait OK.

## Implemented systems (all tested)

- **Idle curve** (per GDC idle-game design): geometric grave costs (×1.6/owned),
  exponential tier/modifier costs, prestige tokens. Balance pass: start 25 souls,
  grave tiers 4s/2.5s/1.5s, lab search 8+4 zombies.
- **Daily quests** (Home tab): 3 random quests per day (conquer / pop / research /
  send / bomb), claim for souls.
- **Graves**: tiers Tombstone 5s / Mausoleum 3s / Crypt 2s (upgrade in place),
  rush (5 souls = instant pop), demolish altar (50% refund), per-plot type toggle
  (Strong unlocked by lab), mass grave (+5/pop), cursed (2× speed), haunted
  (free bomber / 60s), adjacency synergy (+10% per same-tier neighbor), naming.
- **Graveyard upgrades**: Necromancer (+1/pop, 50 souls), Fertile soil (−10%/lvl),
  Walls (raids −5%/lvl), expand rows 3→5 (150×2^n souls; Mall/Moon also unlock).
- **Offline production**: graves keep popping while closed, capped at 8h (localStorage).
- **Raids**: survivor patrols hit the graveyard every ~90–150s, steal 30%−5%/wall lvl of army.
- **Prestige**: "Rise Again" in the Lab once all 6 places are conquered — +6 Brain
  Tokens, fresh map, lab/tokens/grave tiers persist.
- **Rewards**: first-clear ×2 souls per run, 60s chain +20%, conversion 50% small /
  30% high tiers, unique bonuses (Mall→row 4, Airport→bomber, Moon→+10% speed).

## Ideas

Original list: [GRAVES_IDEAS.md](GRAVES_IDEAS.md) (all implemented above).
More lab upgrade ideas (20): [LAB_IDEAS.md](LAB_IDEAS.md).

## Scope

Vanilla HTML/CSS/JS, no build step, no images. Files: `index.html`, `game.js`.
Open `index.html` in a phone browser or serve the folder.
