// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import { afterEach, describe, expect, it, vi } from "vitest";
import { compile, requiredPreparedEmission } from "../src/test262/test262-prepared-entry.js";
import { instantiatePreparedArtifact } from "../src/test262/test262-prepared-runtime.js";
import { agreesWithNode, freshRealmOut, runnerOptions } from "./helpers/prepared-node-agreement.js";

afterEach(() => vi.restoreAllMocks());

const agrees = (body: string) => agreesWithNode(body, true, runnerOptions(), freshRealmOut);

describe("#7959 — observable array conversion", () => {
  it("only emits array conversion when a reachable operation needs it", async () => {
    for (const [source, definitions] of [
      ["var a=[1];if(a.length!==1)throw 1", 0],
      ["var Symbol=3;var a=[1];if(Symbol!==3||a.length!==1)throw 1", 0],
      ["var Symbol=3;var fn=Array.prototype.toString;if(Symbol!==3||fn!==Array.prototype.toString)throw 1", 0],
      ['var a=[1];if(String(a)!=="1" || String([2])!=="2")throw 1', 1],
    ] as const) {
      const result = await compile(source, { ...runnerOptions(), emitWat: true });
      expect(result.errors.filter((error) => error.severity !== "warning")).toEqual([]);
      expect(requiredPreparedEmission(result)).toBeDefined();
      expect(result.wat!.match(/\(func \$__array_to_string\b/g) ?? []).toHaveLength(definitions);
      const start = instantiatePreparedArtifact(result).instance.exports.__module_init as () => void;
      expect(start).not.toThrow();
    }
  }, 120_000);

  it("uses the intrinsic even in a program with no source functions", async () => {
    await agrees("var out = String([2, , [3, 4], null, undefined]);");
  }, 120_000);

  it("calls the join value it read once with the receiver and no arguments, preserving its result", async () => {
    await agrees(`
var a = [1], seen = "";
Object.defineProperty(a, "join", { get: function () {
  seen += "g";
  return function () { seen += this === a ? "c" : "x"; return 19 + arguments.length; };
}});
a.valueOf = function () { seen += "v"; return 7; };
var result = a.toString();
var out = typeof result + "|" + result + "|" + (+a) + "|" + String(a) + "|" + seen;`);
  }, 120_000);

  it("uses the intrinsic object tag on a non-callable join and propagates an abrupt Get", async () => {
    await agrees(`
var a = [1], f = function () {}, marker = {}, caught = false;
var convert = Array.prototype.toString;
Object.prototype.toString = function () { return "replaced"; };
a.join = 1;
var primitive = convert.call(a) + "|" + convert.call(f) + "|" + convert.call(new String("ab"));
Object.defineProperty(a, "join", { get: function () { throw marker; } });
try { String(a); } catch (e) { caught = e === marker; }
var out = primitive + "|" + caught;`);
  }, 120_000);

  it("terminates mutual recursion and permits a later join after an element getter throws", async () => {
    await agrees(`
var a = [1], b = [2, a], caught = false, log = "";
a.push(b);
var cyclic = String(a);
Object.defineProperty(a, "0", { get: function () { throw 13; }, configurable: true });
try { a.join(); } catch (e) { caught = e === 13; }
Object.defineProperty(a, "0", { get: function () {
  log += "e";
  return a.join({toString: function () { log += "s"; return "-"; }});
} });
var out = cyclic + "|" + caught + "|" + a.join() + "|" + log;`);
  }, 120_000);
});
