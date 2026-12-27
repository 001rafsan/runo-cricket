# RUNO Cricket (ক্রিকেট)

A floodlit 3D cricket match in the browser: eleven against eleven, one player against the computer, with the RUNO menu around it.

- **Batting:** pick a direction (arrows, mouse or joystick) and press at the right moment: along the ground, in the air or a block.
  Fifteen named strokes; early or late contact means edges, catches, bowled, leg before.
- **Bowling:** choose the bowler, the landing spot, seam / swing / slower ball or off / leg spin, then time the release.
- Runs are taken automatically; steal one more at a stated run-out risk. Wides, no-balls, free hits, three field settings.
- Television look: score strip, slow-motion replays, crowd, big screens, umpire signals, Bengali commentary captions.
- Levels: easy (sunny afternoon), middle (dusk), hard (night final). Behind the menu the two sides play on by themselves; one click starts your own match in the same ground.
- Classic: 5 overs and 5 wickets. Quick: 2 overs, 3 wickets.

Teams, players and the ground are invented; no real league, player, sponsor or stadium is used.

## How it is made

| File | What it does |
| --- | --- |
| `src/match.js` | the match ball by ball: people, controls, cameras, replays, score |
| `src/crk3d.js` | ball flight, timing, fielding, running and the computer's play (no graphics) |
| `src/stadium.js` | the ground, the crowd, lights, boards, stumps |
| `src/human.js` | the players: one skinned mesh each, posed by a small solver instead of recorded motion |
| `src/crkhud.js`, `src/crksound.js`, `src/crkteam.js` | graphics, synthesised sound, teams and commentary |
| `src/engine.js`, `src/board.js`, `src/play.js` | the table version used by the online rooms on the server |

The people, the crowd and all sounds are made for this game. Grass, pitch and sky start from CC0 photographs:
[Grass001](https://ambientcg.com/a/Grass001) (ambientCG), [dry_ground_01](https://polyhaven.com/a/dry_ground_01) and
[belfast_sunset_puresky](https://polyhaven.com/a/belfast_sunset_puresky),
[kloofendal_48d_partly_cloudy_puresky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) and
[kloppenheim_02_puresky](https://polyhaven.com/a/kloppenheim_02_puresky) (Poly Haven). The title font is Teko (SIL OFL 1.1).

Play: https://001rafsan.github.io/runo-cricket/

```
npm install
npm run dev
npm test
npm run deploy
```
