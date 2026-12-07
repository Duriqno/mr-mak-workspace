# Zombie Invasion — long-term progression proposal

Goal: give the prototype a reason to be played for weeks, not minutes.
Centerpiece: a **prestige reset** ("Rise Again") that converts a run's progress
into a special currency spent on permanent upgrades. Around it: 20+ upgrade
ideas grouped by system. Everything stays 2D-friendly, tap-only, no engine.

## Core: Rise Again (prestige reset)

- A new button in the Boost lab: **"Rise Again"**, unlocked after the first
  conquered place.
- Resetting wipes souls, horde, graves and lab levels — **but** awards
  **Brain Tokens**, a permanent special currency.
- Suggested formula: `tokens = floor(sqrt(totalSoulsEarnedThisRun / 100))`,
  so the first reset needs ~100 lifetime souls (Grandma + Corner Store +
  Cafeteria ≈ 120) and later resets scale up. **Implemented.**
- Tokens are spent in a new **Eternal Lab** tab on upgrades that survive
  every reset.

### Permanent (token) upgrades — pick 5-8 to start

1. **Ancient Teeth** — +1 base raid power per zombie, per level (stacks with Sharper Teeth).
2. **Faster Rot** — graves pop 10% faster per level, permanently.
3. **Rich Afterlife** — each run starts with +50 souls per level.
4. **Free Grave** — each run starts with 1 owned grave per level.
5. **Token Magnet** — +10% more tokens on every future reset, per level.
6. **Second Wind** — once per run, a defeated attack refunds half the zombies.
7. **Graveyard Permit** — plot costs 10% cheaper per level, permanently.
8. **Lich's Bargain** — unlock the next place one conquest earlier, per level.

### Prestige layers beyond the first

9. **Reset challenges** — optional modifiers at reset time ("no boost lab this
   run", "maps reshuffled") that multiply token gain.
10. **Lich Rebirth** — after 25 tokens, unlock a second reset layer with its own
    currency (**Dark Essence**) and a separate permanent tree (bigger, slower
    upgrades: new zombie types, auto-raiders, biome unlocks).

## Zombie roster upgrades

11. **New zombie types** — Skeleton (cheap, power 1), Ghoul (power 2),
    Brute (power 5, slow pop). Each needs its own grave type to pop.
12. **Veteran zombies** — zombies that survive a raid gain XP; a veteran counts
    as +1 power. Encourages not sending ALL every time.
13. **Horde cap** — graveyard size raises the max storable horde (today it is
    effectively uncapped; a cap + cap upgrades adds a sink for big hordes).

## Graveyard depth

14. **Grave tiers** — Mass Grave (pops 5 at once), Mausoleum (pops a Ghoul).
15. **Cursed graves** — random per-run modifier: pops faster, but its zombies
    count as −1 power.
16. **Offline progress** — graves keep popping while the game is closed (capped
    at 8h), with a "Welcome back" bonus.

## Raid map depth

17. **Block types** — Armored (defense ×2), Swarm (low defense, but only counts
    zombies in groups of 5), Cache (souls on conquer), Boss (huge defense, huge
    reward, one per map).
18. **Chain combo** — conquering a block adjacent to the last one grants +2 power
    on the next attack.
19. **Curse spell** — spend souls to halve a targeted block's defense once.
20. **Fog of war** — **implemented**: hexes start hidden, arrival reveals the hex
    and its neighbors, unrevealed hexes can't be tapped, Auto scout expands the
    frontier. (Remaining idea: a paid "reveal one random hex" scouting button.)
21. **Run modifiers** — each run rolls one: Blood Moon (zombies +50% power),
    Holy Ground (defense +50%), Rich Soil (graves pop faster). Shown up front.
22. **New biomes** — beyond the Moon Base: more places with bigger maps and new
    block mixes, unlocked through the Lich Rebirth layer.

## Meta systems

23. **Second currency: Bones** — earned per conquered block, spent only on
    graveyard construction (graves, tiers). Keeps the two economies separable.
24. **Daily quests** — "conquer 3 blocks", "pop 20 zombies": soul/token rewards,
    keeps day-one players engaged.
25. **Achievements** — one-time badges (first reset, first Brute, 100 blocks)
    with permanent small bonuses.
26. **World events** — a random event every run: meteor strike (free souls),
    graveyard shift (map reshuffles), horde frenzy (pop ×2 for 60s).
27. **Sacrifice altar** — convert horde zombies directly into souls, at a worse
    rate than raiding. Emergency cash when a block is just out of reach.
28. **Auto-raider** — a token upgrade that auto-attacks the weakest reachable
    place every 30s (idle-friendly, fits the genre). **Basic version implemented**
    as the free "Auto scout" toggle in Raid mode: it explores safe hexes around
    places (+1 soul each) and avoids defended POIs; the token version can add
    auto-attacking.
29. **Formations** — choose Swarm (power = count) vs Elite (power = count ×
    teeth × 2 but only half the horde can be sent). Tactical layer per attack.
30. **Cosmetics** — grave skins, zombie hats, map themes bought with souls;
    zero power, pure flex. Funds long-term play without breaking balance.

## Recommended first slice (prototype order)

1. ~~Rise Again + Brain Tokens + Eternal Lab with upgrades 1-4~~ **implemented** (4th tab "Eternal", formula /100, two-tap reset).
2. Block types: Cache and Boss (cheap, makes maps feel alive).
3. Zombie types: Ghoul (one new unit teaches the roster system).
4. Daily quests (retention) and offline progress (idle genre staple).

Everything else waits until the first slice is playtested on a phone.
