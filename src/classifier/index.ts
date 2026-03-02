import { AstChange } from "../diff";

export type ChangeClass =
  | "rename"
  | "formatting"
  | "import modification"
  | "prop modification"
  | "JSX structure addition/removal"
  | "function logic modification"
  | "hook dependency change"
  | "conditional rendering change"
  | "state mutation change"
  | "unknown modification";

export interface ClassifiedChange extends AstChange {
  classification: ChangeClass;
}

export function classifyChanges(changes: AstChange[]): ClassifiedChange[] {
  return changes.map((change) => {
    let classification: ChangeClass = "unknown modification";
    const nodeType = change.nodeType || "";
    const path = change.path || "";

    if (nodeType.includes("Import")) {
      classification = "import modification";
    } else if (nodeType.includes("JSX")) {
      if (nodeType === "JSXAttribute" || path.includes("attributes")) {
        classification = "prop modification";
      } else {
        classification = "JSX structure addition/removal";
      }
    } else if (
      path.includes("useEffect") ||
      path.includes("useMemo") ||
      path.includes("useCallback")
    ) {
      if (path.includes("arguments[1]") || path.includes("arguments[id=1]")) {
        classification = "hook dependency change";
      } else {
        classification = "function logic modification";
      }
    } else if (
      nodeType === "Identifier" &&
      change.changeType === "modified" &&
      change.branchNode?.type === "Identifier"
    ) {
      classification = "rename";
    } else if (
      change.changeType === "modified" &&
      change.branchNode &&
      change.branchNode.type !== change.baseNode?.type
    ) {
      classification = "function logic modification";
    } else if (
      nodeType === "IfStatement" ||
      nodeType === "ConditionalExpression" ||
      nodeType === "LogicalExpression"
    ) {
      classification = "conditional rendering change";
    } else if (
      (path.includes("set") && nodeType.includes("Call")) ||
      nodeType === "AssignmentExpression"
    ) {
      classification = "state mutation change";
    } else if (
      [
        "BlockStatement",
        "ReturnStatement",
        "BinaryExpression",
        "CallExpression",
        "ArrowFunctionExpression",
        "FunctionDeclaration",
      ].includes(nodeType)
    ) {
      classification = "function logic modification";
    } else if (
      nodeType === "StringLiteral" ||
      nodeType === "NumericLiteral" ||
      nodeType === "BooleanLiteral"
    ) {
      // General catch for simple values changed inside logic
      classification = "function logic modification";
    }

    return {
      ...change,
      classification,
    };
  });
}
