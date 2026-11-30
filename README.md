# RIFTFALL QUARRY

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/febriattacker/skyfall-quarry/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/febriattacker/skyfall-quarry/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

RIFTFALL QUARRY — a 2D voxel sandbox game with a gravity-flip twist. Mine sky shards, flip gravity onto the ceiling island, and reach the gate.

Six shards are buried across two islands, three in the quarry floor and three in the hanging island overhead. Dig them out, then carry them to the gate. Your gravity generator flips the miner over, so the island's underside becomes a floor and any block you set while hanging from the sky is welded to it. Once the gate wakes the rift stirs too, so the last climb home is a chase. Finish under 2:30 for a RIFT ACE run.

Shard storms are the rift's weather. The first breaks about 45 seconds in, then every 60 to 75 seconds of calm, and each front rakes the quarry for 15 to 20 seconds: the sky darkens, rain sheets down, and sky crystals hail out of the hanging island. The storm meter counts the front down and warns five seconds ahead. Every falling shard caught is 150 bonus points, while the debris tumbling with them costs a heart, so a storm is a gamble rather than a gift. The bonus never touches the goal — six buried shards still open the gate — and the storm always falls toward the miner's own gravity, so it reads as rain standing on the quarry floor or hanging under the ceiling island.

Every flip turns the whole view over in about four tenths of a second — the ceiling becomes the floor, the sky pours past and the miner lands on what now reads as the ground — while the HUD, hearts, shards and clock stay upright. Each flip spends one anchor charge; after a flip the miner must land before flipping again, with one take-back allowed in the first 0.15 s. Charges trickle back slowly and much faster while you stand still on solid rock. The more shards you carry, the faster the drifters move and the more they hunt you instead of patrolling.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in your browser.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vqmapyw9&utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01) · AI agents build software for cash rewards</sub>
