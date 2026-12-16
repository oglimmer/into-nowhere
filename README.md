# Into Nowhere

Open **Into Nowhere.html** in a modern browser for offline play. The game includes the art, fonts and sound engine. No account, API key or package installation is needed.

## Flight controls

| Action | Keyboard | Standard controller | Touch |
| --- | --- | --- | --- |
| Move and turn | WASD or arrows | Left stick or D-pad | Drag the left stick |
| Fire | Hold Space or Z | Hold A or RT | Hold crosshair |
| Turn in place | X or Shift | X or LB | Double arrow |
| Drop bomb after purchase | B or C | B or RB | Bomb button |
| Pause and resume | Escape or P | Start | Pause button |
| Navigate menus | Arrows and Enter | Stick or D-pad and A | Tap |

Fly 10 pixels in the opposite direction to turn automatically. Small corrections and vertical movement preserve your aim. Shots travel one quarter of the playfield width (320 pixels). Long Shot doubles forward range to 640 pixels.

Hold fire for 3.75 volleys per second. Rapid Fire costs 14 coins and doubles the rate of all fitted guns to 7.5 volleys per second. Bombs keep their own cooldown.

Switch on auto-fire in Settings for one-handed play. Landscape gives the largest playfield on a phone. Click or tap the page to unlock sound if the browser blocks audio during controller play.

## Level 01

Eight minutes of flight take you through the outer hull, up the riser, right through the foundry, down the shaft and right into the inner sanctum. Supply docks scroll into view at 1:30, 3:36 and 5:48. Fly into the glowing center of a ring marked SHOP to stop the clock and trade. You can also fly past. Each dock closes after one visit, even if you retry the checkpoint.

Every kill drops one coin. Fly over it before it scrolls away. Coins start moving toward you only within 5 pixels of pickup contact. Buy the Coin Magnet for 10 coins to extend that reach to 50 pixels. Every ten coins collected restore up to four hull points (8% integrity) without spending them.

Both ends of each straight corridor are open. Only the top and bottom walls remain during horizontal flight, and only the left and right walls remain during vertical flight. The ship stays on screen at open edges without taking damage. Cyan chevrons mark the next exit as the camera rounds each bend. You can steer and shoot throughout the turn.

You start with three lives, including your current ship. A full hull has 50 points. Walls cost 6 points on impact, enemies and gates cost 7, and each hostile shot costs 12. Continued contact drains 20 points per second until you break away. Ordinary hits give no protection.

At zero integrity the ship breaks apart. The mission clock pauses while your next ship materializes nearby with full integrity, your coins and upgrades, and a three-second shield. The outer ring shows how much shield time remains. After the third crash, retry from the latest checkpoint with three lives and the loadout saved there. Checkpoints last for the current run. Settings and high score persist when the browser permits local storage.

## The Warden

At 7:00, destroy both gold relays and shoot the exposed eye. The Warden switches sides twice and gets faster each time. Stay close enough to land shots as it retreats.

- **Phase 1** — The Warden alternates between aiming ahead of your flight path and firing a wider spread at your position. Change direction after the targeting ring appears.
- **Phase 2** — Face left. Move sideways out of the marked column before it fires. Breaking the second relay sends a Weaver after you from behind. Turn to shoot it or dodge its blast.
- **Phase 3** — Face right. The Weaver arrives after the first relay. Dodge diagonally to clear both arms of the cross. You have one second before the beams fire.

Between phases and after the final core breaks, fly through the shifting gaps or shoot through the amber debris. Dodge the red shots that follow each wave. Survive until 8:00 to escape.

## The ivory fleet

The first Needle appears about ten seconds into the outer hull. When it stops, a dashed violet line marks its charge. You have one second to dodge clear or shoot it down. Once locked, it cannot turn. If it comes within 88 pixels during its dash, it stops and arms a blast. You have 0.45 seconds to shoot it down or escape the 125-pixel red circle. The explosion costs 20 hull points (40% integrity).

At 0:21, a pair of Weavers enters with a moving electric arc between them. Fly around either end or hit one ship with three standard shots. The arc absorbs shots aimed at its middle and drains integrity on contact. Breaking it clears nearby enemy fire and leaves a coin at the destroyed ship.

At 0:47, the Weavers switch to two separate arcs running to the walls. Follow the moving gap or destroy either Weaver. Watch for both formations in the vertical shafts, where the gaps move left and right.

In both formations, the surviving Weaver breaks free and chases you. When it stops, you have 0.45 seconds to get outside the 105-pixel red circle or shoot it down. The blast costs 15 hull points (30% integrity). Ships that self-destruct drop no coin.

## Development

With Node.js 22 or later, run `npm start` and open [the local game](http://127.0.0.1:8080). The server exposes files only in `public/`. To test from a phone on a trusted LAN, run `HOST=0.0.0.0 npm start` and open the computer's LAN address on port 8080.

- `npm test` runs the simulation tests, including a complete automated flight.
- `npm run build` regenerates the standalone HTML from the source files.
- `public/game.js` owns combat and timing. Rendering, controls and audio live in `render.js`, `main.js` and `audio.js`.
- [Art prompts](ART.md) document the original illustrations. Font licenses are included in `public/fonts/`.
