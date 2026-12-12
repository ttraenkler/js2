// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import { it } from "vitest";
import { agreesWithNode, freshRealmOut, runnerOptions } from "./helpers/prepared-node-agreement.js";

const cases = {
  "standalone program calls its only function value via a computed constructor property": `
    var key = "con" + "structor", make = [][key], array = make(2);
    var out = array.length === 2 && !(0 in array) ? "sparse" : "wrong";`,
  "stored constructor distinguishes holes from real elements and preserves the full argument list": `
    var A = Array, empty = A(), sparse = A(4294967295), singleton = A(undefined), many = A(1,2,3,4,5,6);
    var out = [empty.length, sparse.length, 0 in sparse, singleton.length, 0 in singleton,
      many.length, many[0], many[5]].join("|");`,
  "non-numeric singletons are elements and invalid numeric lengths throw the realm RangeError": `
    var A = Array, object = {valueOf: function(){throw 1}}, ok = A(object)[0] === object;
    function rejected(n) { try { A(n); } catch (e) { return e.name; } return ""; }
    var out = [ok, rejected(-1), rejected(1.5), rejected(NaN), rejected(4294967296)].join("|");`,
  "call ignores its receiver and apply reads its array-like in observable ToLength order": `
    var receiver = {length: 11}, order = "", one = Array.call(receiver, "element");
    var list = {get length() {order += "L"; return 2.9},
      get 0() {order += "0"; return 3}, get 1() {order += "1"; return 5}};
    var two = Array.apply(receiver, list), none = Array.apply(receiver, {length: -1});
    var out = [order, receiver.length, one[0], two[0], two[1], none.length].join("|");`,
  "conversion calls Array with the original receiver and continues after the object result": `
    var value = {valueOf: Array, toString: function(){return this === value ? "17" : "0"}};
    var out = String(+value);`,
  "CreateDataProperty skips inherited setters, and a replaced call method is observed": `
    var hits = 0, A = [].constructor;
    Object.defineProperty(Array.prototype, "0", {set: function(){hits++}, configurable: true});
    var result = A(3,4,5,6);
    A.call = function(){return 11};
    var out = String(hits) + "|" + result[0] + "|" + result.length + "|" + A.call(null);`,
};

it.each(Object.entries(cases))(
  "%s",
  (_label, source) => agreesWithNode(source, true, runnerOptions(), freshRealmOut),
  300_000,
);
