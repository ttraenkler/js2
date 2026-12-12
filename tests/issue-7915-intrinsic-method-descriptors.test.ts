// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import { afterEach, expect, it, vi } from "vitest";
import * as realm from "../src/ir/program/native-realm-requirements.js";
import {
  agreesWithNode,
  abortsAtRunTime,
  freshRealmOut,
  runPrepared,
  runnerOptions,
} from "./helpers/prepared-node-agreement.js";

afterEach(() => vi.restoreAllMocks());

it("returns the held Date and RegExp functions through names, aliases and descriptors", async () => {
  await agreesWithNode(
    `function read(p, k) { return Object.getOwnPropertyDescriptor(p, k); }
     var p = Date.prototype, r = RegExp.prototype;
     var date = read(p, "setUTCMinutes"), re = read(r, "toString");
     var out = typeof date.value + ":" + date.value.name + ":" + date.value.length +
       ":" + date.writable + ":" + date.enumerable + ":" + date.configurable +
       ":" + (date.value === new Date(0).setUTCMinutes) +
       ":" + (p.toGMTString === p.toUTCString) + ":" + p.toGMTString.name +
       ":" + (r.toString === /a/.toString) + ":" + (re.value === r.toString) +
       ":" + re.value.name + ":" + re.value.length + ":" + (read(p, "notAMethod") === undefined);`,
    true,
    runnerOptions(),
    freshRealmOut,
  );
}, 180_000);

it("pins methods on prototype reads through constructor aliases without creating instances", async () => {
  await agreesWithNode(
    `function prototypeOfConstructor(ctor) { return ctor.prototype; }
     var p = prototypeOfConstructor(RegExp), d = prototypeOfConstructor(Date);
     var desc = Object.getOwnPropertyDescriptor(p, "toString");
     var out = "" + (desc.value === RegExp.prototype.toString) + ":" + desc.writable +
       ":" + desc.enumerable + ":" + desc.configurable + ":" + typeof d.getDay +
       ":" + (d.toGMTString === d.toUTCString);`,
    true,
    runnerOptions(),
    freshRealmOut,
  );
}, 180_000);

it("reads a constructor's prototype through folded and run-time keys", async () => {
  await agreesWithNode(
    `function key(k) { return k; }
     var ctor = RegExp;
     var folded = ctor["proto" + "type"];
     var dynamic = RegExp[key("prototype")];
     var out = typeof dynamic.toString + ":" + (dynamic.toString === folded.toString);`,
    true,
    runnerOptions(),
    freshRealmOut,
  );
}, 180_000);

it("keeps a named constructor alone when a computed descriptor query reads an unrelated object", async () => {
  const issued = vi.spyOn(realm, "deriveNativeRealmRequirements");
  expect(
    await runPrepared(
      `var ctor = String;
     function pick(obj, key) { return Object.getOwnPropertyDescriptor(obj, key).value; }
     if (pick({a:73}, "a") !== 73) throw 1;`,
      runnerOptions(),
    ),
  ).toBe("returned");
  const held = issued.mock.results.flatMap((r) => (r.type === "return" ? (r.value?.description.intrinsics ?? []) : []));
  expect(held).toContain("%String%");
  expect(held).not.toContain("%String.prototype%");
}, 180_000);

it("reads replacements independently of the original shared Date function", async () => {
  await agreesWithNode(
    `var p = Date.prototype, original = p.toGMTString;
     p.toGMTString = function () { return 73; };
     var out = "" + (p.toUTCString === original) + ":" + new Date(0).toGMTString() +
       ":" + (Object.getOwnPropertyDescriptor(p, "toGMTString").value === p.toGMTString);`,
    true,
    runnerOptions(),
    freshRealmOut,
  );
}, 180_000);

it("aborts an invoked Date algorithm whose function value is held", async () => {
  expect(
    await abortsAtRunTime(
      "function invoke(f, d) { return f.call(d); } var d = new Date(0); var out = invoke(d.getDay, d);",
      runnerOptions(),
      undefined,
      freshRealmOut,
    ),
  ).toBe("__js_value_unsupported_at");
}, 180_000);
