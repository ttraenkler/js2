// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import type { FuncHandle, TypeHandle, Instr, LocalDef } from "../../../wasm/model/instructions.js";
import { ORDINARY_OBJECT_DESCRIPTOR_ENCODING as flags } from "./ordinary-object-descriptor-common.js";
import { OBJECT_FIELD } from "./object-layouts.js";

/** Set or clear the join-in-progress bit on the receiver's property storage and return its old value. */
export function buildArrayJoinActive(objectType: TypeHandle, bag: FuncHandle): { locals: LocalDef[]; body: Instr[] } {
  const storage = 2;
  const previous = 3;
  return {
    locals: [
      { name: "storage", type: { kind: "ref", typeIdx: objectType } },
      { name: "flags", type: { kind: "i32" } },
    ],
    body: [
      { op: "local.get", index: 0 },
      { op: "call", funcIdx: bag },
      { op: "any.convert_extern" },
      { op: "ref.cast", typeIdx: objectType },
      { op: "local.tee", index: storage },
      { op: "struct.get", typeIdx: objectType, fieldIdx: OBJECT_FIELD.flags },
      { op: "local.set", index: previous },
      { op: "local.get", index: storage },
      { op: "local.get", index: previous },
      { op: "i32.const", value: ~flags.joinActive },
      { op: "i32.and" },
      { op: "i32.const", value: flags.joinActive },
      { op: "i32.const", value: 0 },
      { op: "local.get", index: 1 },
      { op: "select" },
      { op: "i32.or" },
      { op: "struct.set", typeIdx: objectType, fieldIdx: OBJECT_FIELD.flags },
      { op: "local.get", index: previous },
      { op: "i32.const", value: flags.joinActive },
      { op: "i32.and" },
      { op: "i32.eqz" },
      { op: "i32.eqz" },
    ],
  };
}
