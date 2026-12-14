# Can Master finish a simulated game in one second?

14 December 2026 · [Yami 3d](https://github.com/ElTomiHub/tomtom-tcg-playmat/commit/97cfb006081970fd09973f5abc37f671ed023510) · [Individual timings](https://raw.githubusercontent.com/ElTomiHub/tomtom-tcg-playmat/yami-phase-2b-stage-1/docs/yami-rollouts.csv)

**Budget for zero guaranteed full games per decision.** Chrome took 3.19 seconds on average for one Master versus Master game. Only 5 of 30 finished within a second. At that speed a single browser thread averages 0.31 full games per second. Comparing just two candidate moves with one full game each would cost about 6.38 seconds on average.

| Elapsed time | Mean | Median | 95th percentile | Slowest |
|---|---:|---:|---:|---:|
| Setup through game end | 3.19 s | 3.53 s | 6.69 s | 6.97 s |
| After opening setup | 2.97 s | 3.32 s | 6.19 s | 6.72 s |

**How I measured it.** Headless Google Chrome 158.0.8127.108 on Windows, Ryzen 9 6900HX, one game at a time. The extracted 3d preview ran its own rules and Master decisions for both seats. The existing test harness supplied seeded setup, scripted prompts and seat changes. Rendering, animations and deliberate thinking delays were disabled. Browser performance.now() measured the game inside the page, excluding navigation and the automation connection. No engine or planner code changed.

After three warm-ups, seeds 1426030–1426059 covered Djin/Iono, Iono/Hisui, Hisui/Psy Zoo, Psy Zoo/Peter and Peter/Djin (DI, IH, HZ, ZP, PD). Each matchup used all three styles twice. All 30 games finished with zero rollbacks, averaging 15.7 turns and 61 dispatcher steps. Percentiles use nearest rank.

These are opening-to-finish costs on one desktop. Late-game continuations may be shorter. Hidden-card sampling, copying a decision state and phone hardware were not measured. If more lookahead is worth exploring, benchmark short continuations with a time limit and keep the existing choice when time runs out. Full games remain useful offline.
