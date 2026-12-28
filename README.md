# AI Office Tycoon

Start in a garage with three AI agents. Ship tickets, train your own AI model, overtake four rival labs, and finish by shipping Project Singularity.

![The Campus office](docs/11-campus.png)

| Train your own model | Pass your rivals |
| --- | --- |
| ![The model lab](docs/06-lab.png) | ![The market table](docs/07-market.png) |

It runs entirely in the browser. There is no server, no account and no API key, and nothing here calls a real AI model. The game saves itself in the browser's local storage.

## Play

```bash
npm ci
npm run dev
```

`npm run build` writes a static site to `dist/`. Serve that folder from any static host, at any path.

## How it works

- **The goal.** Six chapters lead from the garage to the Singularity. Each has its own goals and reward. There are 14 awards, three difficulty levels and a final grade.
- **Pipeline.** Each ticket goes through plan, code, review and verify. Free agents pick up work on their own, and each role is quick at different stages.
- **Bugs.** Coding adds them, review removes them, and verification fails with the odds shown on the ticket. Three failed builds in a row burn an agent out. Clean tickets in a row raise your pay.
- **Your own model.** Research the Model lab, buy GPUs and train new generations. Choose what the model is good at, how much to test it and what to charge. Better models win subscribers, and your agents can use them for almost nothing.
- **Rivals.** Four labs grow and release models of their own. Pass them on the market table.
- **Research and perks.** 15 projects in three branches, and perks for agents at levels 3, 6 and 9.
- **Thoughts.** Click the bubbles over agents for research, coins or morale.
- **Models and instructions.** Every agent has a model (Nano, Standard, Frontier, or your own) and standing instructions. Both trade speed, bugs, energy and token cost.
- **Money.** Salaries, tokens and power are charged every night. Three nights in a row in debt ends the game. Investors pay up front for a permanent share of your income.
- **Growth.** Coins and reputation move the studio from a garage with 4 desks to a campus with 18. Office items give permanent bonuses.

Keys: `Space` pause, `1` `2` `3` speed, `H` hire, `O` office, `R` research, `L` lab, `C` company.

## Code

| Path | What it is |
| --- | --- |
| `src/game/sim.ts` | The rules for tickets, agents and money. No DOM, seeded randomness |
| `src/game/company.ts` | Research, models, rivals, funding, chapters and awards |
| `src/game/data.ts` | Roles, models, items, events and other content |
| `src/game/office.ts` | Canvas drawing of the office |
| `src/game/engine.ts` | Clock, saving, and the bridge to React |
| `src/ui/` | Panels and dialogs |
| `test/` | Rule tests, a random-input test, and a bot that plays whole games |

`npm test` runs the tests. If you change numbers in `data.ts`, the bot will tell you whether the game can still be won.

## Status

Finished, and not actively maintained. The earlier version, with a Rust backend and a Phaser scene, is in the git history before the rewrite.
