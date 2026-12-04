# Can every world be finished?

Checked with `node tools/prove-worlds.mjs`: the Biscuit preset is trained on the flat track
(60 generations of 40), then given "Train here" rounds of 25 generations when it stops making
progress, at most 8 rounds.

| World | Finished | "Train here" rounds |
|---|---|---|
| Meadow | yes | 0 |
| Gully | yes | 0 |
| Brickyard | yes | 1 |
| Rink | yes | 8 (all of the allowance: the hardest world) |

The Meadow result is also an automated test in `tests/adventure.test.js`.
