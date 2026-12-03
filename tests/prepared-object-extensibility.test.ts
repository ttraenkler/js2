// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import { it } from "vitest";
import { agreesWithNode, runnerOptions } from "./helpers/prepared-node-agreement.js";

it(
  "uses the same extensibility state for direct and extracted Object statics",
  () =>
    agreesWithNode(
      `var inspect = Object.isExtensible;
var lock = Object.preventExtensions;
var object = Object.create(null);
object.existing = 1;
var out = String(inspect(object));
out += "|" + (Object.preventExtensions(object) === object) + "|" + Object.isExtensible(object);
object.newKey = 2;
object.existing = 3;
out += "|" + typeof object.newKey + "|" + object.existing + "|" + inspect(1) + "|" + lock(1);`,
      true,
      runnerOptions(),
    ),
  300_000,
);

it(
  "rejects new strict writes but still calls inherited setters on non-extensible objects",
  () =>
    agreesWithNode(
      `var effect = "";
var proto = { set x(value) { effect += value; } };
var object = Object.preventExtensions(Object.create(proto));
function put(object) { "use strict"; object.x = 2; object.newKey = 3; }
try { put(object); } catch (e) { effect += "|" + (e instanceof TypeError); }
var out = effect + "|" + typeof object.newKey;`,
      true,
      runnerOptions(),
    ),
  300_000,
);
