# Contributing

Pick a small reproducible experiment. Open an issue describing its learning objective, expected numbers and assumptions. For a fix, first reproduce it with synthetic inputs. Please read the [conduct policy](CODE_OF_CONDUCT.md).

1. Fork the repository, create a topic branch and run `npm ci` with Node 24.
2. Keep calculations in src/core.ts and file contracts in src/io.ts. Add Vitest cases for a known result and an invalid input. Document units and boundary behavior.
3. Run `npm run format`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. For visuals, check narrow screens, both languages, keyboard navigation and themes.
4. Open a focused PR with the reproduction, before/after evidence and any limitations. Never attach patient data. Contributions are under MIT.

A first task is to add a bilingual explanation of the Nyquist limit near the frequency input. Test it at a sample rate of 128 Hz with a 64 Hz sine.
