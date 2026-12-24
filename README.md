# Sleep Study Coach

**[Open it](https://amogh-code.github.io/sleep-study-coach/)**

A place to find out what a night of sleep actually does to something you just learned, and what that means for the six hours you have before an exam.

The site is five pages: what it is, what you do, why it exists, how it's made, and the laboratory itself at `docs/play.html`, one click from every page.

Three things to touch, all in the laboratory:

1. **A brain, and a night.** 1600 units hold six real human doodles, each with half rubbed out. Drag the night across it. In deep sleep the network replays fragments; in dream sleep it is driven at random and unlearns whatever it falls into. The missing halves come back.
2. **A night you can wreck.** Drag bedtime and the alarm, tap the evening to leave a coffee. Pressure, circadian phase and caffeine decide when you fall asleep and what stages you get. Push bedtime to 2:30am and the deep sleep collapses.
3. **Exam Thursday.** Six study hours, three days, 24 things to learn. Place them, then let the coach place the same six and compare.

## No language model

There is no API, no model weights downloaded, no network call. The engine is about 1,500 lines of TypeScript:

- `src/engine/dream.ts` — a Hopfield network with a deep-sleep replay beat and a self-limiting dream-sleep unlearning beat
- `src/engine/night.ts` — two-process sleep regulation, a caffeine model, a sleep-onset hazard, stage choice minute by minute
- `src/engine/memory.ts` — power-law forgetting, with a one-off stability multiplier for anything still soft when a night arrives
- `src/engine/coach.ts` — forward-simulates every candidate schedule and hill-climbs

## Checking it

```
npm install
npm test
```

34 checks pin the model to published numbers: deep sleep 19–22% and REM 22–25% of a normal night, caffeine half-life 5 hours, sleep latency ~14 minutes plain and ~33 minutes after 200 mg at 8pm, recall exactly 0.5 at one stability, and a Payne-style evening-versus-morning advantage in the right range.

`node test/pages.mjs` opens all five pages at six screen sizes and checks for overflow, covered links, thumb-sized targets, broken pictures, the corner the signature needs, frame rate, keyboard use and a real touch. `node tools/pictures.mjs` takes the screenshots on the product pages by playing the tool.

The forgetting shape was checked separately against 13 million real second-language reviews (`research/duolingo/`). That check is in `project.json` under limits, including where it disagrees with the laboratory studies.

## Credits

Drawings: [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) by Google, CC BY 4.0.
Review data: [Duolingo half-life regression dataset](https://github.com/duolingo/halflife-regression).

Built by Amogh Sai Krishnan.
