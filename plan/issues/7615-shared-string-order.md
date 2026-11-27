---
id: 7615
title: "Share the native UTF-16 string comparison definition"
status: done
created: 2026-11-27
updated: 2026-11-27
completed: 2026-11-27
assignee: codex
priority: high
feasibility: easy
reasoning_effort: medium
task_type: refactor
area: runtime
goal: core-semantics
sprint: current
horizon: s
es_edition: ES5
related: [3167, 3518, 7614]
---

# Share native string comparison

Move the existing UTF-16 comparator and its locals into the WasmGC runtime so a standalone Prepared provider can use the same definition. Keep registration and the function signature in their existing allocator. Share guarded flattening and flat field casts across comparison, equality, and the native string wrapper.

Verify the emitted standalone binary against the previous emitter for empty strings, prefixes, differing code units, and surrogate ordering. Prepared provider selection and two-dynamic-operand coercion remain follow-up work.
