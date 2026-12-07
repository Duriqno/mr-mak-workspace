# Zombie Bowling — one-page design

Chosen from the "20 zombie 2D ideas" tab of the 15 Scrap Mobile Games card.
Zombie theme + mobile + 2D-friendly, in one screen.

## Hook

League night at the alley. The pins are zombies: they wobble, they groan, and
they refuse to fall. Your secret weapon is the nudge — a swipe across the lane
that shoves any wobbling pin over the line.

## Core loop

1. Flick up to roll the ball down the lane.
2. Ball knocks pins; pins wobble (they do not fall on their own).
3. Swipe left/right to nudge wobbling pins — 3 nudges per rack.
4. Pins whose tilt passes the tipping point fall and score.
5. Next rack. 5 racks total. Highest total wins.

## Controls (touch first)

- Swipe up: roll the ball (speed = swipe speed).
- Swipe left/right: nudge wobbling pins (limited per rack).
- Tap: restart after game over.
- Mouse drag works the same on desktop.

## Art budget (2D-friendly)

Flat shapes only: lane = two rectangles, ball = circle, pin = rounded capsule
with a green circle head, two dot eyes, and a wavy mouth. Two-frame wobble
(rotation oscillation). No sprites, no images, no animation library.

## Win / lose

No lose state — score chasing only. Game over after rack 5 shows the total
and a one-line roast ("A strike is just ten slow handshakes").

## Prototype scope

Single HTML5 canvas, vanilla JS, no dependencies, runs from a phone browser.
Files: `index.html`, `game.js` in this folder. Open `index.html` directly or
serve the folder with any static server.
