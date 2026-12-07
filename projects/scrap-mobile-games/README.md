# 15 Scrap Mobile Games

Fifteen small, funny mobile game concepts. The goal is to pick the single
funniest one and turn it into a playable prototype — not to build all fifteen.

## The contract

- Each idea must be scrappy: one screen, one core verb, touch controls
  (tap / swipe / drag), and a round that lasts under three minutes.
- Target mobile first: portrait play, thumb-reachable controls, works with
  sound off.
- Funny beats pretty. Placeholder art is fine; the joke has to land.
- Prototype in a lightweight HTML5 canvas stack (for example Phaser or plain
  canvas + a tiny build step) so it runs in a mobile browser with no engine
  install. Confirm the recipient's setup before committing to an engine.

## Where the ideas live

The [Workspace card](../../workspace/2026-12-06_scrap-mobile-games/report.html)
has four tabs: the original fifteen concepts, fifteen zombie-themed ones,
twenty designed to be drawable with flat 2D shapes, and twenty more that are
both zombie-themed and 2D-friendly. Each idea lists hook, core loop, controls
and the funny bit. Read all seventy, pick the one that makes you laugh out
loud, and replace this brief with that game's design.

## Chosen: Zombie Invasion

Second pick from the owner: a zombie invasion game. **Graveyard mode**
is idle — buy grave slots with souls, each pops a zombie every 5 seconds.
**Raid mode** is a procedurally generated hex travel map with fog of war —
march your horde across it (movement costs zombies), get adjacent to a place
like Grandma's House, and open its **battle page**: a 5-lane fight where you
assign your army to fighters, sappers (clear barricades) and runners (secure
bridges) before charging. **Boost lab mode**
spends souls on upgrades that make zombies stronger in raids and pop faster.
**Eternal mode** is the prestige reset: "Rise Again" wipes the run for permanent
Brain Tokens spent on upgrades that survive every reset. Design in
[zombie-invasion/DESIGN.md](zombie-invasion/DESIGN.md); prototype in
[zombie-invasion/index.html](zombie-invasion/index.html).

## Side prototype: Zombie RTS open map

An open, pannable Lords-Mobile-style world map (no tiles, no fog): your
graveyard grows an army, you tap interest points (houses, brain caches) and send
squads that visibly march and fight on arrival. Design in
[zombie-rts-map/DESIGN.md](zombie-rts-map/DESIGN.md); prototype in
[zombie-rts-map/index.html](zombie-rts-map/index.html).

## Earlier pick: Zombie Bowling

The winner from the zombie 2D tab: flick the ball down the lane, zombie pins
wobble but refuse to fall, and swipe sideways to nudge them over. One-page
design in [zombie-bowling/DESIGN.md](zombie-bowling/DESIGN.md); playable flat-2D
prototype in [zombie-bowling/index.html](zombie-bowling/index.html) — open it in
a phone browser or serve the folder statically.

## Next implementation

Playtest the prototype on a phone, then tune pin wobble, nudge strength and
rack count. Record what was actually played and what was checked in the
Workspace card.
