# Zombie RTS — grave upgrade ideas (15) + key-point reward tiers

**Status: all 15 grave ideas + reward tiers implemented and tested** (see DESIGN.md
"Implemented systems"; tests cover each feature individually).

## Graves: 15 ideas

Current: tap a plot to buy a grave (10 + 8×owned souls); each owned grave pops
+1 zombie (Classic, or Strong after the lab breed) every 5s.

1. **Grave tiers** — upgrade a grave in place: Tombstone (5s) → Mausoleum (3s)
   → Crypt (2s), each costing souls and a small zombie sacrifice.
2. **Mass grave** — a premium plot that pops 5 zombies at once, slower bar.
3. **Cursed grave** — pops 2× faster but its zombies count as −1 power until purified.
4. **Grave specialization** — dedicate a plot to Classic or Strong (toggle), so you
   can mass-produce one type without the lab.
5. **Graveyard expansion** — buy extra rows beyond 3×3 (up to 4×4, 5×5), cost scales.
6. **Grave defense** — graves can be raided by survivors' patrols; upgrade "Walls"
   to protect a % of stored army, or lose some on a raid event.
7. **Fertile soil** — lab/soul upgrade that shortens pop time globally (stacks).
8. **Haunted grave** — rare plot that pops a free Bomber every 60s.
9. **Grave naming/customization** — name plots, purely cosmetic flex (cheap souls).
10. **Offline production** — graves keep popping while the game is closed (capped 8h).
11. **Sacrifice altar** — destroy an owned grave to refund half its cost + a soul burst.
12. **Grave synergy** — adjacent same-tier graves give +10% pop speed (2×2 bonus etc.).
13. **Necromancer** — hire one (one-time soul cost): each grave pops +1 extra zombie.
14. **Grave rush** — button on an owned grave: pay souls to instantly fill its bar.
15. **Prestige graves** — after N conquests, graves carry over one level into the next run.

## Key-point rewards: small vs high tiers

Current: every point gives flat souls; innocents convert at 50%.

- **Small points (caches, Grandma)**: quick souls + small innocents trickle — fast loop.
- **Mid points**: souls + unlock lab searches / bomb-factory discount.
- **High points (Mall, Airport, Moon Base)**: big souls + **unique rewards** —
  e.g., Airport: +1 free bomber; Moon Base: permanent +10% march speed; Mall: unlock 4th grave row.
- **Tiered rescue bonus**: higher points have more innocents, but conversion rate
  drops (50% small → 30% high) unless the lab's Honeyed Words is leveled.
- **First-clear bonus**: double souls the first time each point is conquered per run.
- **Chain bonus**: conquering two points within 60s grants +20% souls on the second.
