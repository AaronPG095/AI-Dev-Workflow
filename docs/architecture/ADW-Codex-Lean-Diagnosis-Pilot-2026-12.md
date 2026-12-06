# Codex failure diagnosis pilot

The bounded direct run and two Gatekeeper runs all found the same carriage-return mismatch in a Node test. Keep rollout on hold. Both Gatekeeper workers used more model requests and more uncached input than the direct worker in this sample.

| Measured interval | Model | Requests | Input | Cached input | Uncached input | Output | Seconds |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Direct worker | Luna high | 4 | 99,843 | 95,872 | 3,971 | 874 | 30.72 |
| Gatekeeper worker, existing parent | Luna high | 7 | 232,349 | 216,704 | 15,645 | 1,615 | 51.90 |
| Gatekeeper worker, fresh parent | Luna high | 5 | 154,997 | 142,464 | 12,533 | 1,692 | 49.41 |
| Existing parent, dispatch to interpretation | Astra medium | 2 | 137,726 | 136,960 | 766 | 367 | 52.78 |
| Fresh parent, handoff to final | Astra medium | 5 | 137,809 | 124,416 | 13,393 | 688 | 78.11 |

Each worker received a fresh context and the same fixture. The command was `node --test --test-reporter=tap diagnosis.test.mjs`. Expected labels were `['north', 'south']`, actual labels were `['north\r', 'south']`, and the assertion at line 6 failed with exit 1. Both Gatekeeper workers returned a retrievable artifact handle. The existing parent's worker fetched the raw log for the location and sent a separate completion message. The fresh parent's final identified the fixture file and omitted the assertion line.

Counts come from changes in cumulative Codex session usage. Parent times overlap worker times. The existing parent interval begins at dispatch and ends at its first verification of the worker result. The fresh interval includes reading the handoff and returning a final response. Planning, implementation and independent PR review were shared and excluded from both intervals. Parent intervals therefore describe the observed work with unequal boundaries. They cannot isolate the effect of parent age. The account meter and Antigravity were unmeasured.

The first live candidate motivated two corrections: include the failing test location in the deterministic excerpt and explicitly reserve intermediate worker messages for blockers. Use a matched full-job comparison before widening rollout.

After the correction, a live rerun returned the test name, both differing values, assertion line and test exit together from the deterministic TAP selector. The post-fix check verified correctness. It did not measure paid requests. The live host router returned the requested two source lines using local Ollama. On this Windows host, the separate CLI launcher hit PowerShell execution policy. Real CLI fallback therefore remains unverified on this machine; the integration tests cover the transport and preservation of evidence on failure.
