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

On the same b2c11020514b main, the final capability-qualified patch restores 24 ES5 runtime failures and the later-edition Array.prototype.toString/call-with-boolean.js. The comparison covers 184 files. The unchanged nine JS-host and direct outputs are byte-identical on this base.

A local binding named Symbol can hold a number without mutating realm hooks. The existing compiler conservatively treats references to that name as possible symbol use. Holding and comparing the intrinsic method, and invoking an overridden toString, succeed under a local binding on both main and this patch. An explicit call of the intrinsic under such a binding, directly or through a held function, retains the previous runtime refusal. Without this binding, both forms return the string from the realm's join. A genuine Symbol.toStringTag hook is outside the current Prepared realm. In the 7,011 passing runtime sources of the official ES5 edition, every rebuilt source hash matched the official ledger and none contained a reference to Symbol. The remaining 430 passes were expected parse failures.
