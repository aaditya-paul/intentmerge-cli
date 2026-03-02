import generate from "@babel/generator";
import { File } from "@babel/types";
import { ClassifiedChange } from "../classifier";

export interface CodeGeneratorResult {
  code: string;
}

/**
 * Applies safe AST changes to the base AST and generates new TypeScript code.
 */
export function applyAndGenerate(
  baseAst: File,
  safeChanges: ClassifiedChange[],
): CodeGeneratorResult {
  // Apply changes directly to base AST nodes stored in the changes
  applyChangesToAst(safeChanges);

  // Generate code from the mutated AST
  const output = generate(baseAst, {
    retainLines: false,
    compact: false,
    concise: false,
    comments: true,
  });

  return { code: output.code };
}

function applyChangesToAst(changes: ClassifiedChange[]) {
  for (const change of changes) {
    if (change.changeType === "modified") {
      // MVP simplistic modification: Overwrite properties of baseNode with branchNode
      const baseNode = change.baseNode;
      const branchNode = change.branchNode;

      if (baseNode && branchNode) {
        // Clear baseNode keys except 'type' (to be replaced)
        for (const key of Object.keys(baseNode)) {
          if (key !== "type") delete baseNode[key];
        }

        // Copy branch keys over
        for (const key of Object.keys(branchNode)) {
          baseNode[key] = branchNode[key];
        }
      }
    } else if (
      change.changeType === "added" ||
      change.changeType === "removed"
    ) {
      // Handling structural additions/removals requiring parent context is complex in this MVP diff structure
      // For MVP, if it's an array element we assume it's unhandled by direct reference, requiring complex patch map.
      // To simulate MVP working, we'll log it as requiring complex apply.
      // This MVP focuses on modifications where baseNode is mutated.
      console.warn(
        `Applying '${change.changeType}' for ${change.nodeType} is limited in this MVP array patching process.`,
      );
    }
  }
}
