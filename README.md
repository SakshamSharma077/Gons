# Facet Rush

An original polygon survival arena built for the Gons repository. Play on [Vercel](https://gons-theta.vercel.app).

Collect glowing bars to grow from a triangle to twelve sides. Each pickup earns 10 points. Spend a side to fire, or shoot for free as a vulnerable triangle. Hits strip two sides and earn 25 points. Shattering a triangle earns 100. Dash through incoming shots, then wait three seconds to recharge.

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag on the left |
| Aim and fire | Point and hold left click | Drag on the right |
| Dash | Space or right click | Tap Dash |
| Menu | Esc or P | Tap the menu icon |

## Modes

Online runs last up to four minutes. A Node WebSocket server simulates movement, collisions and scoring at 50 steps per second. Each room holds up to 12 people alongside 14 bots. The online count includes human players only. Rooms are local to a function instance. Separate Vercel instances may put simultaneous players in different arenas. Disconnected runs end, and there is no shared account or global ranking.

Solo runs use the same simulation in your browser with 17 bots, pause support and no time limit. Your best score and preferences stay in that browser.

## Run locally

Use Node.js 22 or newer. Run `npm ci`, then `npm start` and visit [localhost](http://127.0.0.1:4173). Run `npm test` for the simulation and two-client integration tests.

## Deploy

Vercel serves `public/` directly and runs `api/arena.js` as a WebSocket function. The project uses the Other preset, the repository root and the included vercel.json. There are no API keys, client dependencies or build steps.

## Credits

Characters, arena art, wordmark, and synthesized effects are original to this game. Nunito is bundled under the [SIL Open Font License](public/OFL.txt).
