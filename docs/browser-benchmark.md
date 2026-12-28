# Browser timing pilot

Local Mac, Apple M4 Pro, macOS 27.3. Chrome 159.0.8154.113 in Playwright headless mode, Italian, 1380 × 890 CSS pixels. Warm production preview on loopback with offline readiness confirmed. Measured on 2026-12-28 on the final local evaluation build with offline cache ID 9eca2ff8afdd. Run `node scripts/browser-benchmark.mjs` while the production preview is listening on port 4173.

Three warm-ups, 20 measured samples per row, median and 19th sorted value in milliseconds. “First” starts with the synthetic insertion of 9,999 code points and waits until statistics are ready. “Type” replaces the last digit of a 10,000-point input. “Cancel” interrupts analysis of 100,000 ASCII points, checking that the worker has been detached and controls have returned. Each interval ends after two animation frames as a proxy for visible response. These measurements exclude real keyboard latency, hardware display latency and independent verification of worker process shutdown.

| Scenario | Median (ms) | p95 (ms) |
| --- | ---: | ---: |
| first-ASCII | 33.3 | 33.4 |
| type-ASCII | 33.4 | 34.2 |
| first-mixed | 33.3 | 33.4 |
| type-mixed | 33.3 | 33.8 |
| first-emoji | 50.1 | 66.7 |
| type-emoji | 33.4 | 33.9 |
| first-combining | 33.3 | 33.4 |
| type-combining | 33.3 | 33.5 |
| first-line | 33.3 | 33.6 |
| type-line | 33.3 | 34.0 |
| first-controls | 33.3 | 33.6 |
| type-controls | 33.3 | 33.4 |
| cancel-100000 | 32.6 | 32.7 |

An earlier run on the same Mac reached 49.9 ms p95 on the dense-control typing sample. Variability between runs matters near the 50 ms target. The device limits remain provisional. Repeat this pilot on physical Android and iPad hardware, include cold starts, measure memory including workers and validate against the broader [engine matrix](benchmarks.md).
