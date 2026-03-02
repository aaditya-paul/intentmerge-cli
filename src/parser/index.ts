import { parse } from "@babel/parser";
import { File } from "@babel/types";

export interface ParsedAstResult {
  ast: File;
  code: string;
}

/**
 * Parses a TypeScript or TSX file into a Babel AST
 * @param code Source code
 * @param isTsx Whether the file contains JSX/TSX
 * @returns Parsed Babel File AST
 */
export function parseCode(
  code: string,
  isTsx: boolean = true,
): ParsedAstResult {
  const ast = parse(code, {
    sourceType: "module",
    plugins: [
      "typescript",
      ...(isTsx ? ["jsx" as const] : []),
      "decorators-legacy",
    ],
  });

  normalizeAst(ast);

  return { ast, code };
}

/**
 * Normalizes the AST by removing location data and formatting noise
 * which makes deep equality checks easier.
 */
export function normalizeAst(node: any) {
  if (typeof node !== "object" || node === null) return;

  delete node.loc;
  delete node.start;
  delete node.end;
  delete node.extra;

  for (const key in node) {
    if (Object.prototype.hasOwnProperty.call(node, key)) {
      const child = node[key];
      if (Array.isArray(child)) {
        child.forEach(normalizeAst);
      } else if (typeof child === "object") {
        normalizeAst(child);
      }
    }
  }
}
