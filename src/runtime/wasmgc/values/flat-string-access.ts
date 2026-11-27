// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import type { Instr } from "../../../wasm/model/instructions.js";

export function flattenStringParameters(flatType: number, flattenHandle: number, indices: readonly number[]): Instr[] {
  return indices.flatMap<Instr>((index) => [
    { op: "local.get", index },
    { op: "ref.test", typeIdx: flatType },
    { op: "i32.eqz" },
    {
      op: "if",
      blockType: { kind: "empty" },
      then: [
        { op: "local.get", index },
        { op: "call", funcIdx: flattenHandle },
        { op: "local.set", index },
      ],
    },
  ]);
}

export function castFlatReads(body: readonly Instr[], flatType: number): Instr[] {
  return body.flatMap<Instr>((instruction) => {
    if (instruction.op === "struct.get" && instruction.typeIdx === flatType)
      return [{ op: "ref.cast", typeIdx: flatType }, instruction];
    if (instruction.op === "if")
      return [
        {
          ...instruction,
          ...(instruction.then ? { then: castFlatReads(instruction.then, flatType) } : {}),
          ...(instruction.else ? { else: castFlatReads(instruction.else, flatType) } : {}),
        },
      ];
    if (instruction.op === "block" || instruction.op === "loop" || instruction.op === "try_table")
      return [{ ...instruction, body: castFlatReads(instruction.body, flatType) }];
    return [instruction];
  });
}
