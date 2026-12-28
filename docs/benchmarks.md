# Preliminary engine benchmarks

## Findings and scope

The local run produced 1,880 valid warm measurements across 94 combinations, with no execution errors. Three combinations reached the preview ceiling. At 9,999 points the largest warm p95 was 1.57 ms for analysis, 1.43 ms for comparison and 1.43 ms for preview. At 100,000 points full analysis peaked at a 15.37 ms p95. The 384,000-byte Han probe reached 21.34 ms. The million-point stress test reached a 142.09 ms p95 and the highest analysis process RSS was 392.4 MiB.

Keep the provisional 128,000 UTF-16 unit and 384,000 byte ceilings for local trials. Move analysis over 10,000 units off the main thread. The boundary rows here probe the engine directly, including inputs a size check would refuse. The bytes+ case exceeds both ceilings. Verify the UI refusal and preservation of the prior document separately.

R13 remains open. Record visible typing response (50 ms), time to useful output below 10,000 points (100 ms) and interruption latency (250 ms) in the browser. Include worker memory, file reads and comparison of two inputs. Repeat on a reference iPad and mid-range Android phone. Use the more restrictive measured limit before making a support claim.

## Method

2026-12-28T18:23:42.093Z · Node 24.11.1 · ICU 77.1 · Unicode 16.0 in ICU · darwin arm64 · Apple M4 Pro · 24 GiB

Each row runs in a fresh Node process with synthetic input. Cold time includes TypeScript module loading and first execution. It excludes process creation and fixture preparation. Each cold call precedes three warmups and twenty measured calls. Median averages ranks 10 and 11. The p95 is rank 19. All times are milliseconds. Errors appear in the status column. The runner retries up to 40 measured calls in total.

Peak RSS is the process high-water mark in MiB. Δ is its excess over resident memory after fixture preparation and one explicit garbage collection, before module loading. This includes runtime and startup costs. The UI, browser, worker transport, rendering and cancellation are outside these measurements.

Counts refer to the first body. The recurring samples cover ASCII lines, mixed scripts, emoji sequences, combining marks, an unbroken ASCII line and dense controls. The final token can end mid-grapheme to match the requested point count. Boundary probes use ASCII or three-byte Han characters with a final ASCII point in bytes+. Direct calls deliberately bypass the UI size checks. One million points is a stress case.

Reproduce the tables with `node scripts/benchmark.mjs` on Node 24.

## Full analysis

| Sample | Points | UTF-8 bytes | UTF-16 units | Cold | Median | p95 | Peak RSS | Δ | Valid | Status |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| ASCII | 1000 | 1000 | 1000 | 66.41 | 0.10 | 0.20 | 90.8 | 44.3 | 20 | complete |
| mixed | 1000 | 1942 | 1000 | 63.96 | 0.16 | 0.21 | 95.4 | 49.1 | 20 | complete |
| emoji | 1000 | 3418 | 1584 | 67.37 | 0.11 | 0.20 | 94.4 | 48.2 | 20 | complete |
| combining | 1000 | 1500 | 1000 | 65.22 | 0.08 | 0.13 | 94.6 | 48.1 | 20 | complete |
| line | 1000 | 1000 | 1000 | 66.72 | 0.06 | 0.12 | 90.0 | 43.4 | 20 | complete |
| controls | 1000 | 1875 | 1000 | 63.20 | 0.15 | 0.25 | 93.4 | 46.9 | 20 | complete |
| ASCII | 9999 | 9999 | 9999 | 71.45 | 0.89 | 1.09 | 95.6 | 49.2 | 20 | complete |
| mixed | 9999 | 19409 | 9999 | 68.54 | 1.42 | 1.57 | 96.1 | 49.3 | 20 | complete |
| emoji | 9999 | 34164 | 15832 | 61.62 | 0.85 | 0.95 | 94.1 | 47.6 | 20 | complete |
| combining | 9999 | 14999 | 9999 | 64.28 | 0.66 | 0.76 | 94.6 | 48.0 | 20 | complete |
| line | 9999 | 9999 | 9999 | 69.72 | 0.51 | 0.59 | 93.6 | 47.0 | 20 | complete |
| controls | 9999 | 18747 | 9999 | 70.62 | 1.21 | 1.30 | 99.8 | 53.0 | 20 | complete |
| ASCII | 10000 | 10000 | 10000 | 70.83 | 0.91 | 0.99 | 94.7 | 48.1 | 20 | complete |
| mixed | 10000 | 19410 | 10000 | 68.06 | 1.45 | 1.57 | 96.9 | 50.3 | 20 | complete |
| emoji | 10000 | 34168 | 15834 | 68.49 | 0.87 | 0.97 | 94.9 | 48.2 | 20 | complete |
| combining | 10000 | 15000 | 10000 | 68.74 | 0.64 | 0.73 | 96.3 | 49.8 | 20 | complete |
| line | 10000 | 10000 | 10000 | 66.38 | 0.51 | 0.58 | 96.2 | 49.6 | 20 | complete |
| controls | 10000 | 18750 | 10000 | 69.62 | 1.22 | 1.30 | 100.3 | 53.7 | 20 | complete |
| ASCII | 100000 | 100000 | 100000 | 80.15 | 8.67 | 10.75 | 144.2 | 97.5 | 20 | complete |
| mixed | 100000 | 194118 | 100000 | 78.72 | 13.93 | 15.37 | 148.7 | 101.8 | 20 | complete |
| emoji | 100000 | 341668 | 158334 | 70.83 | 8.47 | 9.14 | 133.6 | 86.5 | 20 | complete |
| combining | 100000 | 150000 | 100000 | 75.34 | 6.02 | 6.39 | 117.6 | 71.1 | 20 | complete |
| line | 100000 | 100000 | 100000 | 77.45 | 5.13 | 5.73 | 140.8 | 94.3 | 20 | complete |
| controls | 100000 | 187500 | 100000 | 83.61 | 12.02 | 12.88 | 190.8 | 144.1 | 20 | complete |
| ASCII | 1000000 | 1000000 | 1000000 | 163.28 | 82.70 | 85.92 | 381.8 | 334.4 | 20 | complete |
| mixed | 1000000 | 1941176 | 1000000 | 218.58 | 140.25 | 142.09 | 362.8 | 314.2 | 20 | complete |
| emoji | 1000000 | 3416668 | 1583334 | 156.08 | 84.39 | 89.32 | 343.6 | 293.9 | 20 | complete |
| combining | 1000000 | 1500000 | 1000000 | 134.43 | 60.21 | 62.31 | 336.6 | 288.0 | 20 | complete |
| line | 1000000 | 1000000 | 1000000 | 122.98 | 49.83 | 52.94 | 387.8 | 339.8 | 20 | complete |
| controls | 1000000 | 1875000 | 1000000 | 199.84 | 118.45 | 122.03 | 392.4 | 344.0 | 20 | complete |
| units | 128000 | 128000 | 128000 | 76.67 | 6.51 | 7.64 | 147.1 | 100.3 | 20 | complete |
| units+ | 128001 | 128001 | 128001 | 76.17 | 6.38 | 7.55 | 148.5 | 101.8 | 20 | complete |
| bytes | 128000 | 384000 | 128000 | 87.37 | 20.77 | 21.34 | 201.8 | 155.3 | 20 | complete |
| bytes+ | 128001 | 384001 | 128001 | 81.72 | 21.09 | 22.01 | 201.3 | 154.6 | 20 | complete |

## Comparison against a second body differing at the last point

| Sample | Points | UTF-8 bytes | UTF-16 units | Cold | Median | p95 | Peak RSS | Δ | Valid | Status |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| ASCII | 1000 | 1000 | 1000 | 48.23 | 0.02 | 0.07 | 74.7 | 28.3 | 20 | complete |
| mixed | 1000 | 1942 | 1000 | 47.51 | 0.16 | 0.23 | 81.7 | 35.2 | 20 | complete |
| emoji | 1000 | 3418 | 1584 | 52.28 | 0.11 | 0.21 | 84.0 | 37.8 | 20 | complete |
| combining | 1000 | 1500 | 1000 | 49.64 | 0.11 | 0.20 | 82.4 | 36.0 | 20 | complete |
| line | 1000 | 1000 | 1000 | 41.69 | 0.01 | 0.06 | 74.7 | 28.3 | 20 | complete |
| controls | 1000 | 1875 | 1000 | 54.18 | 0.14 | 0.28 | 80.6 | 34.1 | 20 | complete |
| ASCII | 9999 | 9999 | 9999 | 49.46 | 0.10 | 0.11 | 79.0 | 32.5 | 20 | complete |
| mixed | 9999 | 19409 | 9999 | 55.68 | 1.29 | 1.43 | 80.8 | 34.4 | 20 | complete |
| emoji | 9999 | 34164 | 15832 | 50.22 | 0.87 | 1.00 | 81.9 | 35.2 | 20 | complete |
| combining | 9999 | 14999 | 9999 | 56.10 | 0.93 | 1.02 | 85.0 | 38.4 | 20 | complete |
| line | 9999 | 9999 | 9999 | 48.58 | 0.09 | 0.11 | 80.1 | 33.6 | 20 | complete |
| controls | 9999 | 18747 | 9999 | 41.34 | 1.06 | 1.16 | 82.2 | 35.5 | 20 | complete |
| ASCII | 10000 | 10000 | 10000 | 42.78 | 0.11 | 0.12 | 78.8 | 32.4 | 20 | complete |
| mixed | 10000 | 19410 | 10000 | 50.06 | 1.26 | 1.42 | 80.5 | 34.2 | 20 | complete |
| emoji | 10000 | 34168 | 15834 | 54.46 | 0.83 | 0.92 | 84.4 | 37.9 | 20 | complete |
| combining | 10000 | 15000 | 10000 | 55.25 | 0.94 | 0.98 | 86.1 | 39.8 | 20 | complete |
| line | 10000 | 10000 | 10000 | 46.56 | 0.09 | 0.10 | 76.6 | 30.2 | 20 | complete |
| controls | 10000 | 18750 | 10000 | 54.36 | 1.06 | 1.23 | 85.4 | 39.2 | 20 | complete |
| ASCII | 100000 | 100000 | 100000 | 49.14 | 0.88 | 1.11 | 76.8 | 30.3 | 20 | complete |
| mixed | 100000 | 194118 | 100000 | 66.98 | 12.15 | 12.69 | 89.6 | 43.1 | 20 | complete |
| emoji | 100000 | 341668 | 158334 | 62.29 | 8.01 | 8.14 | 95.2 | 48.5 | 20 | complete |
| combining | 100000 | 150000 | 100000 | 59.38 | 8.75 | 9.06 | 102.7 | 56.1 | 20 | complete |
| line | 100000 | 100000 | 100000 | 42.97 | 0.82 | 0.91 | 77.0 | 30.5 | 20 | complete |
| controls | 100000 | 187500 | 100000 | 65.95 | 10.01 | 10.41 | 89.9 | 43.3 | 20 | complete |
| ASCII | 1000000 | 1000000 | 1000000 | 59.42 | 10.45 | 10.92 | 81.1 | 33.6 | 20 | complete |
| mixed | 1000000 | 1941176 | 1000000 | 182.54 | 123.76 | 126.41 | 181.5 | 133.0 | 20 | complete |
| emoji | 1000000 | 3416668 | 1583334 | 137.20 | 82.64 | 84.54 | 241.7 | 191.9 | 20 | complete |
| combining | 1000000 | 1500000 | 1000000 | 148.78 | 91.18 | 94.06 | 208.2 | 159.4 | 20 | complete |
| line | 1000000 | 1000000 | 1000000 | 54.05 | 9.15 | 9.53 | 79.9 | 32.3 | 20 | complete |
| controls | 1000000 | 1875000 | 1000000 | 148.60 | 100.37 | 101.93 | 179.4 | 130.7 | 20 | complete |

## Preview with all rules enabled and LF as the target

Rows marked “preview limit” measure a refusal above 10,000 edits. No partial plan can be applied.

| Sample | Points | UTF-8 bytes | UTF-16 units | Cold | Median | p95 | Peak RSS | Δ | Valid | Status |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| ASCII | 1000 | 1000 | 1000 | 37.61 | 0.06 | 0.08 | 72.3 | 25.9 | 20 | complete |
| mixed | 1000 | 1942 | 1000 | 48.09 | 0.04 | 0.07 | 73.9 | 27.4 | 20 | complete |
| emoji | 1000 | 3418 | 1584 | 46.91 | 0.03 | 0.08 | 75.4 | 29.0 | 20 | complete |
| combining | 1000 | 1500 | 1000 | 46.70 | 0.02 | 0.06 | 71.6 | 25.1 | 20 | complete |
| line | 1000 | 1000 | 1000 | 44.45 | 0.01 | 0.06 | 71.9 | 25.5 | 20 | complete |
| controls | 1000 | 1875 | 1000 | 51.80 | 0.14 | 0.24 | 80.5 | 34.0 | 20 | complete |
| ASCII | 9999 | 9999 | 9999 | 47.24 | 0.38 | 0.72 | 82.8 | 36.4 | 20 | complete |
| mixed | 9999 | 19409 | 9999 | 47.34 | 0.14 | 0.22 | 77.4 | 30.9 | 20 | complete |
| emoji | 9999 | 34164 | 15832 | 47.62 | 0.19 | 0.25 | 79.3 | 32.8 | 20 | complete |
| combining | 9999 | 14999 | 9999 | 43.49 | 0.13 | 0.14 | 76.7 | 29.6 | 20 | complete |
| line | 9999 | 9999 | 9999 | 41.98 | 0.10 | 0.11 | 79.2 | 32.7 | 20 | complete |
| controls | 9999 | 18747 | 9999 | 55.08 | 1.11 | 1.43 | 91.7 | 45.3 | 20 | complete |
| ASCII | 10000 | 10000 | 10000 | 49.06 | 0.57 | 0.75 | 81.8 | 35.3 | 20 | complete |
| mixed | 10000 | 19410 | 10000 | 50.62 | 1.30 | 1.45 | 84.6 | 37.9 | 20 | complete |
| emoji | 10000 | 34168 | 15834 | 47.36 | 0.17 | 0.23 | 75.8 | 29.4 | 20 | complete |
| combining | 10000 | 15000 | 10000 | 49.42 | 0.13 | 0.40 | 77.9 | 31.1 | 20 | complete |
| line | 10000 | 10000 | 10000 | 45.79 | 0.10 | 0.12 | 77.9 | 31.3 | 20 | complete |
| controls | 10000 | 18750 | 10000 | 55.89 | 1.18 | 1.38 | 93.7 | 47.2 | 20 | complete |
| ASCII | 100000 | 100000 | 100000 | 42.12 | 1.20 | 1.45 | 92.6 | 46.1 | 20 | complete |
| mixed | 100000 | 194118 | 100000 | 48.88 | 0.99 | 1.05 | 81.5 | 34.7 | 20 | complete |
| emoji | 100000 | 341668 | 158334 | 50.29 | 1.81 | 1.91 | 81.1 | 34.4 | 20 | complete |
| combining | 100000 | 150000 | 100000 | 47.53 | 0.97 | 1.03 | 77.9 | 31.4 | 20 | complete |
| line | 100000 | 100000 | 100000 | 47.97 | 0.65 | 0.69 | 77.2 | 30.7 | 20 | complete |
| controls | 100000 | 187500 | 100000 | 58.21 | 4.98 | 5.38 | 104.5 | 58.0 | 20 | preview limit |
| ASCII | 1000000 | 1000000 | 1000000 | 53.01 | 3.00 | 3.24 | 90.4 | 42.8 | 20 | preview limit |
| mixed | 1000000 | 1941176 | 1000000 | 58.65 | 9.98 | 10.27 | 121.3 | 73.0 | 20 | complete |
| emoji | 1000000 | 3416668 | 1583334 | 65.42 | 18.34 | 19.51 | 145.1 | 95.4 | 20 | complete |
| combining | 1000000 | 1500000 | 1000000 | 59.71 | 10.13 | 10.48 | 110.3 | 61.5 | 20 | complete |
| line | 1000000 | 1000000 | 1000000 | 47.94 | 6.64 | 6.98 | 97.1 | 49.8 | 20 | complete |
| controls | 1000000 | 1875000 | 1000000 | 101.45 | 46.93 | 51.32 | 156.3 | 107.8 | 20 | preview limit |
