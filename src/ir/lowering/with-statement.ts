// Copyright (c) 2026 Loopdive GmbH. Licensed under Apache-2.0 WITH LLVM-exception.
import { isNumberCompoundAssignOperator } from "../analysis/operand-admissibility.js";
import { ts } from "../../ts-api.js";
import {
  preparedWithBindingName,
  preparedWithVarInitializers,
  type WithVarInitializer,
} from "../../shared/var-declaration-lists.js";
import { PREPARED_WITH_OBJECT } from "../../shared/contracts/in-operator-helper.js";
import type { IrFunctionBuilder } from "../builder.js";
import { irRuntimeFuncRef } from "../callable-bindings.js";
import { JS_TAG_IDS } from "../js-tag-domain.js";
import { demoteToLegacy, refuseUnselected } from "../outcomes.js";
import { emitPreparedHasProperty } from "../native-in.js";
import { irDynamic, type IrValueId } from "../nodes.js";

/**
 * #4206 first IR slice: a closed inline object literal plus an ordinary
 * synchronous function expression. Each literal field becomes a `withField`
 * scope binding backed by the one receiver SSA value. A closure captures that
 * receiver and rehydrates the field binding in `liftClosureBody`, so reads and
 * writes remain invocation-time object operations after this statement exits.
 */
export function closedWithEnvironment(
  statement: ts.WithStatement,
  builder: IrFunctionBuilder,
  funcName: string,
  unselected: true | undefined,
  lowerLiteral: (literal: ts.ObjectLiteralExpression) => IrValueId,
) {
  if (!ts.isObjectLiteralExpression(statement.expression) || !ts.isBlock(statement.statement))
    demoteToLegacy(
      "body-shape-rejected",
      `ir/from-ast: with target/body outside the closed-object IR slice (${funcName})`,
    );
  const receiver = lowerLiteral(statement.expression);
  const type = builder.typeOf(receiver);
  if (type.kind !== "object")
    refuseUnselected(unselected, "body-shape-rejected", `ir/from-ast: with target not closed (${funcName})`);
  const fields = type.shape.fields.map(
    ({ name, type }) => [name, { kind: "withField", receiver, name, type }] as const,
  );
  return { statements: statement.statement.statements, fields };
}

type Mutation = NonNullable<ReturnType<typeof withMutation>>;
type WithWrite = WithVarInitializer | Mutation;

export function preparedWithWrites(body: ts.Statement, allowVar: boolean): readonly WithWrite[] | undefined {
  const mutation = withMutation(body);
  return mutation ? [mutation] : allowVar ? preparedWithVarInitializers(body) : undefined;
}

/** Resolve each reference before reading the property or evaluating an initializer.
 * A getter may delete its property; PutValue still uses the original receiver. */
export function emitPreparedWithWrites(
  receiverValue: IrValueId,
  writes: readonly WithWrite[],
  builder: IrFunctionBuilder,
  lowerValue: (expr: ts.Expression) => IrValueId,
  mutateMember: (write: Mutation, member: { target: IrValueId; key: IrValueId; sloppy: boolean }) => void,
  writeOuter: (write: WithWrite) => void,
): void {
  const target = builder.emitCall(irRuntimeFuncRef(PREPARED_WITH_OBJECT), [receiverValue], irDynamic());
  if (target === null) throw new Error("Prepared with ToObject has no result");
  for (const write of writes) {
    const key = builder.emitBox(builder.emitStringConst(write.name.text), irDynamic(JS_TAG_IDS.String));
    builder.emitIfStmt({
      cond: emitPreparedHasProperty(builder, target, key),
      then: builder.collectBodyInstrs(() => {
        if ("expr" in write) mutateMember(write, { target, key, sloppy: true });
        else builder.emitDynMemberSet(target, key, lowerValue(write.initializer), true);
      }),
      else: builder.collectBodyInstrs(() => writeOuter(write)),
    });
  }
}

/** A discarded mutation whose operands require only one name lookup in the with environment. */
function withMutation(body: ts.Statement) {
  while (ts.isBlock(body) && body.statements.length === 1) body = body.statements[0]!;
  if (!ts.isExpressionStatement(body)) return;
  const expr = body.expression;
  if (ts.isBinaryExpression(expr)) {
    if (
      ts.isIdentifier(expr.left) &&
      preparedWithBindingName(expr.left.text) &&
      ts.isNumericLiteral(expr.right) &&
      isNumberCompoundAssignOperator(expr.operatorToken.kind)
    )
      return { name: expr.left, rhs: expr.right, op: expr.operatorToken.kind, expr };
  } else if (
    (ts.isPostfixUnaryExpression(expr) || ts.isPrefixUnaryExpression(expr)) &&
    (expr.operator === ts.SyntaxKind.PlusPlusToken || expr.operator === ts.SyntaxKind.MinusMinusToken) &&
    ts.isIdentifier(expr.operand) &&
    preparedWithBindingName(expr.operand.text)
  ) {
    return { name: expr.operand, rhs: null, op: expr.operator, expr };
  }
}
