# Facet Rush

[Play the game](https://gons-theta.vercel.app) · A minimalist polygon survival game for keyboard or touch.

Your edge count is your ammunition and your place on the board. Start as a triangle, collect a spinning line, then decide when to spend that fourth edge. There is no score multiplier, timer or growth cap.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrows | Drag on the left |
| Shoot along your last move | Tap or hold Space | Tap or hold on the right |
| View the maze | Hold Tab | Hold the edge counter |
| Menu | Esc or P | Tap the menu icon |

Click the triangle beside your nickname to cycle colors. Select Online or Solo underneath Play.

## Arena rules

- Each new maze has 24 connected rooms. You move one tile at a time and can reverse in the middle of a step.
- One hit knocks out an unprotected player, even the leader. The attacker takes about two thirds of the victim's edges. The rest stay on the tile for anyone to claim.
- Missed shots turn into pickups at the wall. Fire down the same lane toward an incoming shot to cancel both and leave a double pickup.
- A teal ring indicates temporary spawn protection. Shooting ends protection. A red outline and arrow show a bot preparing to shoot.
- More edges improve firing speed. The polygon keeps its footprint as it grows. Above 64 sides the outline uses 64 segments for rendering, and the counter keeps the full value.

## Online and solo

The WebSocket server runs 50 simulation steps per second. Rooms have 25 bots and room for up to 12 humans. Only humans count toward the online total. Quick replays can rejoin the same maze on the same server instance. Separate Vercel function instances can put simultaneous players in separate rooms.

Solo uses the same simulation offline and has a pause menu. If the server connection ends mid-run, including at the Vercel function duration limit, the client continues in solo mode from the last snapshot. Other players become bots, positions round to the nearest tile, and shots in flight clear. Best edge counts, names and preferences stay in the current browser.

## Development

With Node.js 22 or newer, run `npm ci`, then `npm start`. Open [localhost](http://127.0.0.1:4173). Use `npm test` for movement, combat, map connectivity, continuity and two-client tests.

Vercel serves `public/` and runs `api/arena.js` as a WebSocket function. Use the Other preset, the repository root and the included vercel.json. No API key is needed.

## Credits

Inspired by the risk of spending your own sides in Sam Hogan’s [Gons.io](https://gons.io/). Facet Rush uses original maps, artwork, sounds and rules for counterfire and dividing the spoils. Nunito is bundled under the [SIL Open Font License](public/OFL.txt).
