# makefun-survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/makimoto/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/makimoto/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**LASTLIGHT COVE.** An original top-down survival game in the browser. You are the keeper of a beacon that went dark, stranded on a small tidal island. Gather driftwood, berries, stone, palm fronds and fish by day; craft a campfire, a lean-to shelter and a spear before dusk; keep to the firelight at night, when the Dusk Hounds — shadow wolves with ember eyes — come down from the treeline and rain squalls douse untended fires. Sleep costs hunger, raw fish is a poor meal next to cooked, and every stick of driftwood burned for warmth is one the beacon will not get. On day 3, repair the beacon and be rescued.

Three vitals (Health, Hunger, Warmth), a six-slot inventory, a day/night cycle with dawn and dusk, weather, and a score with a grade. Played with keyboard and mouse, no network, no build step. The screenshots in `screenshots/` are single moments of one canonical seeded run played through the game's own rules by its autopilot, so every number on them agrees.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

To hand the game in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---
<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
