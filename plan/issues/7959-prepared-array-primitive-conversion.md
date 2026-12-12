---
id: 7959
title: "Convert arrays through their observable realm methods in Prepared standalone"
status: in-progress
created: 2026-12-12
updated: 2026-12-12
priority: high
horizon: s
feasibility: medium
reasoning_effort: high
task_type: feature
goal: ir-full-coverage
related: [7354, 7579, 7716, 7746, 7914]
sprint: current
---

# Convert arrays through their observable realm methods in Prepared standalone

On December 12, 21 of the 1,012 former ES5 passes that fail on main `a13aed1f3aba` stopped in OrdinaryToPrimitive. Replaying all 21 original sources against their recorded source hashes and reading their actual Wasm abort sites identified 18 array conversions and three unrelated function-source gaps. The other 124 former passes stopping in the generic unsupported helper included no further array-conversion aborts.

## Implementation Plan

- In `ordinary-to-primitive.ts`, pass arrays through the same hint-ordered method lookup and invocation as other objects. Keep the separate refusal for Date's conversion.
- In `dynamic-array-join.ts`, implement the realm's Array.prototype.toString using the existing ToObject, ordinary Get, callback call, and intrinsic object-tag builders. Use the same identity rung for ordinary conversion and explicit toString calls. Reuse the existing conversion-helper lifter to install a single body only when emitted IR references it. A join read matching the intrinsic runs the shared object-level join algorithm. Handle overwritten methods, borrowed calls and abrupt completions.
- Preserve the existing generic join loop for every receiver. Record recursive entry on its backing object with a private flag and clear it in a finally clause. A recursive call still observes length and separator conversion before it skips element enumeration.
- Validate the original array sites, node-observable coercion order, cyclic arrays, and borrowed or replaced methods. Compare the affected Test262 method directories against the same main, and compare the JS-host and direct outputs byte for byte.

## Verification

The program `test/language/expressions/unary-plus/S9.3_A5_T2.js` previously stopped at its tenth check, numeric conversion of an Array constructed with five elements. Its other checks pass independently. The matching real result must come from the complete prepared standalone program and original harness.

The December 12 official ES5 ledger at `b2c11020514b` records 7,441/9,029 passes. A targeted replay compared this exact main and the final compiler in the original harness across 184 files (136 ES5 and 48 later-edition files). All 79 previous pass verdicts were preserved. Of the 25 newly passing runtime cases, 24 belong to ES5 and one is `Array/prototype/toString/call-with-boolean.js`. All 25 executed on Prepared Standalone WasmGC with source hashes matching the failing records. The remaining 76 runtime failures and four compile errors retain their verdicts. The 184-file candidate run timed out during compilation on six prior passes and one prior runtime failure. Each reproduced its expected result with the same time limits on rerun. One baseline compilation also needed a rerun.

The two programs that only read array length, one with a local binding named Symbol, remain byte-identical to their original outputs (28,597 and 28,666 bytes on `b75023b0`). All nine combinations of three representative programs and JS host, JS host direct or standalone direct produced identical bytes and imports on the b2c main and candidate.

| Acorn 8.16.0 corpus artifact | Clean main `b2c11020514b` | With array conversion | Increase |
| --- | ---: | ---: | ---: |
| Raw Wasm | 2,884,790 B | 2,887,671 B | 2,881 B |
| Binaryen O4 | 2,849,998 B | 2,852,873 B | 2,875 B |

Both builds of the pinned parser matched all 23 ASTs and both public API controls at each optimization level. The compiler reported zero abort bodies and all four binaries had zero imports.

A local binding named Symbol can hold a number without mutating realm hooks. The existing compiler conservatively treats references to that name as possible symbol use. Holding and comparing the intrinsic method, and invoking an overridden toString, succeed under a local binding on both main and this patch. An explicit call of the intrinsic under such a binding, directly or through a held function, retains the previous runtime refusal. Without this binding, both forms return the string from the realm's join. A genuine Symbol.toStringTag hook is outside the current Prepared realm. In the 7,011 passing runtime sources of the official ES5 edition, every rebuilt source hash matched the official ledger and none contained a reference to Symbol. The remaining 430 passes were expected parse failures.


## Coordination

The broader #7914 Slice 1 implementation already includes the realm's Array.prototype.toString on `claude/7914-slice1-array-algorithms` at `021ac8f6379e`. Its checkpoint is paused. #7959 supplies the smaller current-main patch and measurements to its owner for one coordinated landing. The source commit is `c9ee14ffe4ba`.
