# Integrated Round 1 performance evidence

> The findings below record the earlier source. See the [local checkout update](ROUND1_INTEGRATED_QA.md#local-checkout-update) for the verified cart and browser results.


**This is not a browser/GPU benchmark, frame-rate claim, memory-byte measurement or production capacity certification.** Production remains 20. The measurement uses the actual renderer and mesh JSON inside Workspace 4's development host with mocked DOM, WebGL, texture decoding and animation scheduling. Repeated/mixed placements are renderer-only grids, not certified valid customer arrangements. The two20-pearl integration cases separately verify placement/history/JSON, not GPU speed.

Command from the delivery directory:

```sh
node tools/renderer-policy-probe.cjs /path/to/crazycakelady evidence/renderer-policy-probe.json
```

Environment: Node 22.16.0, Linux; viewport 640 x 480, device ratio 1; five warmup frames and 20 measured frames per sample. The probe triggers yaw plus projection for each piece. Shared-host timing is variable; results are not a mobile-device budget. The mixed fixture has at most eight unique variant identities, not 20 unique fully textured models. Assets warm in the same host as counts rise.

| Workload | Pieces | Unique variants | Node CPU median per mocked tick (ms) | Mock drawElements/frame | Warm bufferData/frame | Live mock buffers | Live mock textures |
|---|---:|---:|---:|---:|---:|---:|---:|
| repeated | 1 | 1 | 0.084 | 4 | 0 | 26 | 0 |
| repeated | 10 | 1 | 0.116 | 22 | 0 | 26 | 0 |
| repeated | 20 | 1 | 0.263 | 42 | 0 | 26 | 0 |
| mixed | 1 | 1 | 0.073 | 4 | 0 | 26 | 0 |
| mixed | 10 | 8 | 0.195 | 30 | 0 | 40 | 12 |
| mixed | 20 | 8 | 0.551 | 60 | 0 | 40 | 12 |

Both host disposals left zero tracked mock buffers, textures, programs, shaders, listeners and pending frames. Warm samples made zero bufferData calls (an absent recorded key means no such call). These are command/resource-accounting observations, not driver memory cleanup proof.

Interpretation: repeated-instance buffers are reused; drawing still scales with instance/material work. Do not divide these CPU medians into an advertised FPS, infer smooth phone performance or extrapolate a supported higher count. Genuine selection/drag latency, GPU rasterization, texture decode/upload, initial network load, browser heap and physical device thermal/memory behavior are NOT RUN/BLOCKED. W4 owns the real-device performance gate and capacity policy; no cap adjustment is justified by this probe.
