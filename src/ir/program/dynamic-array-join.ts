// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import type { IrInstr, IrValueId } from "../core/nodes.js";
import { realmMethodId } from "./builtin-prototype-keys.js";
import { identityTest } from "./dynamic-builtin-methods.js";
import type { BuiltinCall, Call } from "./builtin-method-algorithms.js";
import { arrayLikeReceiver, indexKey, lengthOfArrayLike } from "./dynamic-array-like.js";
import { indexLoop, readSlot } from "./dynamic-index-loop.js";
import type { ObjectStaticBuilders } from "./dynamic-object-statics.js";
import { callbackCall, getNamed, realmCall } from "./dynamic-realm-calls.js";
import { unlessStringObject } from "./own-property-guards.js";
import { objectTagOf } from "./dynamic-object-tag.js";
import { BOOLEAN, CARRIER, carried, numberConst, statementIf } from "./dynamic-value-types.js";
import { appendText, emptyText } from "./slot-instrs.js";

const METHOD = "join";

/** Array.prototype.join (including borrowed calls) reads the actual receiver before visiting its indexed properties. */
export function arrayJoin(b: ObjectStaticBuilders, call: BuiltinCall, result: IrValueId): IrInstr[] {
  return arrayLikeReceiver(
    b,
    call,
    METHOD,
    undefined,
    (object) => joinObject(b, call.instr, object, call.args[0]),
    result,
  );
}

function joinObject(b: ObjectStaticBuilders, instr: IrInstr, object: IrValueId, separator?: IrValueId) {
  return unlessStringObject(b, instr, b.program, object, undefined, (r) =>
    joinElements(b, instr, object, separator, r),
  );
}

/** Length is snapshotted before separator conversion. Every index uses ordinary Get, including holes. */
function joinElements(
  b: ObjectStaticBuilders,
  instr: IrInstr,
  object: IrValueId,
  separator: IrValueId | undefined,
  result: IrValueId,
): IrInstr[] {
  const [length, separatorText, zero, active] = Array.from({ length: 4 }, b.fresh);
  const output = b.slot(`${METHOD} output`, { kind: "externref" });
  const append = (text: IrValueId) => appendText(b, instr, output, text);
  const defaultSeparator = (r: IrValueId) => [b.text(",", r)];
  const separatorConversion = () => {
    if (separator === undefined) return defaultSeparator(separatorText);
    const missing = b.holds(instr, separator, ["undefined"]);
    return [
      ...missing.instrs,
      b.branch(missing.cond, defaultSeparator, (r) => b.stringOf(instr, separator, r), separatorText),
    ];
  };
  const visit = (index: IrValueId): IrInstr[] => {
    const [nonfirst, key, element, elementText] = Array.from({ length: 4 }, b.fresh);
    const absent = b.holds(instr, element, ["undefined", "null"]);
    return [
      { kind: "binary", op: "f64.gt", lhs: index, rhs: zero, result: nonfirst, resultType: BOOLEAN },
      statementIf(nonfirst, append(separatorText)),
      ...indexKey(b, index, key),
      realmCall("js.object.get", [object, key, object], element),
      ...absent.instrs,
      statementIf(absent.cond, [], [...b.stringOf(instr, element, elementText), ...append(elementText)]),
    ];
  };
  // A reentrant join still reads length and converts the separator. It skips only element enumeration.
  return [
    ...lengthOfArrayLike(b, instr, object, length).instrs,
    ...separatorConversion(),
    numberConst(0, zero),
    ...emptyText(b, output),
    ...b.selectorCall("js.object.array-join-active", [object], 1, active),
    statementIf(
      active,
      [],
      [
        {
          kind: "try",
          body: indexLoop(b, `${METHOD} index`, zero, length, visit),
          finallyBody: b.selectorCall("js.object.array-join-active", [object], 0, b.fresh()),
          result: null,
          resultType: null,
        },
      ],
    ),
    readSlot(output, result, CARRIER),
  ];
}

/** Array.prototype.toString (§23.1.3.36) reads join once and calls it with the original object. */
export function arrayToString(b: ObjectStaticBuilders, instr: Call): IrInstr[] {
  const receiver = instr.args[0]!;
  const call = { instr, receiver, detached: true };
  const stringOf =
    (object: IrValueId) =>
    (r: IrValueId): IrInstr[] => {
      const [join, tag] = [b.fresh(), b.fresh()];
      const read = getNamed(b, object, "join", join);
      const callable = b.holds(instr, join, ["function"]);
      const callJoin = (answer: IrValueId) => {
        const original = identityTest(
          b,
          instr,
          realmMethodId("Array.prototype", "join"),
          join,
          joinObject(b, instr, object),
        );
        return [
          ...original.instrs,
          b.branch(
            original.cond,
            original.answer,
            (r) => callbackCall(b, instr, "Array.prototype.toString", join, object, [], r),
            answer,
            CARRIER,
          ),
        ];
      };
      const fallback = (answer: IrValueId) => [...objectTagOf(b, b.program, instr, object, tag), carried(tag, answer)];
      return [...read.instrs, read.get, ...callable.instrs, b.branch(callable.cond, callJoin, fallback, r, CARRIER)];
    };
  return arrayLikeReceiver(b, call, "toString", undefined, stringOf, instr.result!);
}
