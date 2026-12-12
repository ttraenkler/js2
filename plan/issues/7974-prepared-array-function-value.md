---
id: 7974
title: "Call the Array constructor as a Prepared function value"
status: done
completed: 2026-12-12
created: 2026-12-12
updated: 2026-12-12
priority: high
horizon: s
feasibility: medium
reasoning_effort: high
task_type: bugfix
goal: ir-full-coverage
related: [7352, 7557, 7560, 7967]
sprint: current
---

# Call the Array constructor as a Prepared function value

On main `b3af88fca4418`, a stored Array constructor could reach an unsupported
function call. Reading `Array.call` or `Array.apply` failed at compile time. An object
using Array as its valueOf method trapped during ordinary conversion.

## Implementation Plan

Dispatch the realm's Array singleton in `dynamic-builtin-call.ts` through the ordinary built-in caller.
The one-argument case uses the existing algorithm in `dynamic-array-constructors.ts`. Other
arities create an array of the argument count and define an own data property
for every argument. Function.prototype.call and apply perform their usual
receiver and argument-list processing. The partial Array catalog can prove its
own shape lacks call, apply and bind and can read their current inherited values.

The Node/V8 differential covers sparse and dense arrays, invalid numeric lengths,
an ignored explicit receiver, the order of apply getters, ordinary primitive
conversion, a replaced call property and an inherited numeric setter. A wrong
reference value must fail in the standalone module.

## Scope of verification

The independent reads of `this.Symbol` and
`Object.getOwnPropertySymbols(Date.prototype)` already trapped on this main commit.
They still trap independently of array length assignment. This change addresses
the callable Array dependency of that work.
