# RUNO · ক্রিকেট

A whole cricket match in the browser: eleven against eleven in a full stadium, by day, at dusk or under the floodlights. On
phones (landscape) and computers.

Play: https://001rafsan.github.io/runo-cricket/

**How it plays**

- Quick match of 1 to 20 overs, a chase in the last two overs, a knock-out cup, and nets for practice.
- **Batting:** pull the stick where the ball should go and press as the ring closes: front foot, back foot, a special stroke, or
  leave it. Push, stroke or loft. Twenty-odd strokes, from the cover drive to the reverse sweep; early or late means an edge,
  a miss, bowled or leg before.
- **Bowling:** choose the bowler, the place, the kind of ball (swing, cutters, slower ball; off break, doosra, googly, flipper)
  and stop the meter. Power, even and spread fields by the real limits.
- Runs, overthrows, wides, no-balls and free hits, run-outs, stumpings, reviews with the ball's path drawn, super over.
- A match is kept after every over and can be gone on with later.
- Keyboard, touch or gamepad. The picture adjusts itself to slower machines.

Teams, players, the ground and its sponsors are invented; no real league, player, sponsor or stadium is used.

**How it is made**

- `src/ck/`, numbers only, tested in Node: `ball.js` (flight, swing, spin, bounce), `bat.js` (strokes and contact), `field.js`,
  `sim.js` (one ball from the run-up to the throw), `rules.js` (the laws of the match), `teams.js`.
- `src/ck/`, the picture: `people.js` (bodies, kits, faces), `rig.js`, `pose.js`, `moves.js`, `actor.js` (movement), `world.js` (ground, crowd,
  light), `stage.js`, `cams.js`, `post.js`, `audio.js` (every sound is made in the browser), `ui.js`, `input.js`, `main.js`.
- `art/`: the Blender and Python scripts that build the stadium, the crowd and the players.
- `server/`: rooms for the older game, one Cloudflare Worker with a Durable Object.

**The older game** (with online rooms) is still here: open `classic.html` or choose it in the menu.

```
npm install
npm run dev
npm test
npm run deploy
```

People: Microsoft Rocketbox Avatars (MIT). Surfaces, trees, skies: Poly Haven (CC0). Fonts: SIL OFL. Full texts: `public/licences.txt`.
