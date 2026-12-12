---
id: 7957
title: "Prepare constant global eval declarations through direct and indirect calls"
status: done
sprint: current
assignee: ttraenkler/codex
created: 2026-12-12
updated: 2026-12-12
completed: 2026-12-12
priority: high
horizon: s
feasibility: medium
reasoning_effort: high
task_type: implementation
area: ir
goal: ir-full-coverage
related: [7363]
---

## Implementation Plan

Use the existing global declaration evaluator for a discarded `(0, eval)(source)` in sloppy Script scope. Establish intrinsic identity at the reference on the right of the comma. Fold literal-only string additions before parsing. Exercise shadowed or replaced eval, an effectful receiver, computed source, caller strictness and observed completions.

Compare the prepared source selections on public main `838d7d6b9e15` and the candidate across Test262. Execute every changed file and the previous 54 eval controls with the same original harness, commit and permitted source modes. Compare bytes on the JS-host and direct routes.

## Results

The selector changed for 88 files on Test262 `b363f29d3c43`. On the 84 affected ES5 files, verified Standalone IR WasmGC passes rose from 0 to 46. Ten came from direct eval and 36 from indirect eval. The remaining 38 ES5 files and four files in later editions still fail compilation. Both builds passed all 54 controls. Eight compatibility fixtures produced 24 byte-identical artifacts across the default JS-host, direct JS-host and direct standalone routes. The complete list of recovered files is in [PR 8005](https://github.com/loopdive/js2/pull/8005).
