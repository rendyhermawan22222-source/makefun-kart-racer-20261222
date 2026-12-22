# makefun-kart-racer-20261222

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/rendyhermawan22222-source/makefun-kart-racer-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/rendyhermawan22222-source/makefun-kart-racer-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**BRAKEBLOOM GRAND PRIX** — an original kart racer built around one risk/reward
mechanic: every named corner has a BRAKE BOARD and a green ripening zone before
it. Brake inside the green and a boost bloom ripens at the corner exit — grab it
to bank points and boost. Over-brake and it half-rots (EARLY), brake past the
board and it sours (LATE), never brake and run WIDE for nothing. Every exit is
graded CLEAN / EARLY / LATE / WIDE.

- 20 tracks × 2 directions = 40 layouts, 140 named corners, 5 cups, weather and surfaces
- 16 drivers with named karts, stats (speed/accel/grip/luck) and AI personalities
- 8 original items: Sunplum Boost, Bramble Bomb, Pollen Shield, Gust Fan, Mudpot,
  Magnet Bee, Clockwork Acorn, Dewdrop Veil
- Drift, item boxes, lap counter, live standings, minimap, bloom meter, results
  podium with a full bloom report
- Score formula on screen: finish points + 150×CLEAN + 60×EARLY + 25×LATE
  + 40×blooms banked − 30×spins
- Canvas only, no assets, no network. Keyboard + mouse.

Controls: WASD/arrows drive · S/↓ brake (ripen!) · Shift/Space drift · E or click
use item · P pause · M mute · Esc garage. In the garage: arrows pick a driver,
PgUp/PgDn pick a track, R toggles reverse, Enter starts.

## Run it

```sh
# play: serve game/ statically, e.g.
python3 -m http.server 8080 --directory game
# hand-in program (writes game/, screenshots/, dossier.json to /output):
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
