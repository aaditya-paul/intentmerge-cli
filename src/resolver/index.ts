import * as t from "@babel/types";
import { ClassifiedChange } from "../classifier";

export interface ResolutionResult {
  confidenceScore: number;
  resolutionType: "auto-safe" | "manual-required";
  safeChangesToApply: ClassifiedChange[];
  conflicts: {
    path: string;
    changeA: ClassifiedChange;
    changeB: ClassifiedChange;
  }[];
}

/**
 * Deterministically resolves AST conflicts based on intent classification.
 */
export function resolveConflicts(
  changesA: ClassifiedChange[],
  changesB: ClassifiedChange[],
): ResolutionResult {
  const safeChanges: ClassifiedChange[] = [];
  const conflicts: ResolutionResult["conflicts"] = [];

  // Group changes by path
  const mapA = new Map<string, ClassifiedChange>();
  changesA.forEach((c) => mapA.set(c.path, c));

  const mapB = new Map<string, ClassifiedChange>();
  changesB.forEach((c) => mapB.set(c.path, c));

  let totalScore = 100;

  // Evaluate changes in A
  for (const [path, changeA] of mapA.entries()) {
    const changeB = mapB.get(path);
    if (!changeB) {
      // Independent change in A
      safeChanges.push(changeA);
      continue;
    }

    // Both changed the exact same path
    const isSafe = evaluateConflict(changeA, changeB);
    if (isSafe) {
      // For MVP, if they are identical safe changes or compatible, we take A's change
      // Or if one is rename and one is logic, we'd need a compound change, but for MVP we push both
      // and let Patch Generator handle it.
      safeChanges.push(changeA);
      if (
        changeA.classification !== changeB.classification ||
        changeA.changeType !== changeB.changeType
      ) {
        safeChanges.push(changeB);
      }
    } else {
      totalScore -= 20; // Penalize score for each unsafe conflict
      conflicts.push({ path, changeA, changeB });
    }

    // Remove from B to avoid double counting
    mapB.delete(path);
  }

  // Add remaining independent changes from B
  for (const changeB of mapB.values()) {
    safeChanges.push(changeB);
  }

  const resolutionType = conflicts.length > 0 ? "manual-required" : "auto-safe";

  return {
    confidenceScore: Math.max(0, totalScore),
    resolutionType,
    safeChangesToApply: safeChanges,
    conflicts,
  };
}

function evaluateConflict(
  changeA: ClassifiedChange,
  changeB: ClassifiedChange,
): boolean {
  // If exact same change, it's a silent merge (safe)
  if (
    changeA.changeType === changeB.changeType &&
    changeA.classification === changeB.classification
  ) {
    if (
      JSON.stringify(changeA.branchNode) === JSON.stringify(changeB.branchNode)
    ) {
      return true; // Exact identical change
    }
  }

  const classA = changeA.classification;
  const classB = changeB.classification;

  // Safe Rules
  if (
    (classA === "formatting" && classB !== "formatting") ||
    (classB === "formatting" && classA !== "formatting")
  )
    return true;
  if (
    (classA === "rename" && classB === "function logic modification") ||
    (classB === "rename" && classA === "function logic modification")
  )
    return true;
  if (classA === "import modification" && classB === "import modification")
    return true;
  if (
    classA === "JSX structure addition/removal" &&
    classB === "JSX structure addition/removal"
  )
    return true; // (assuming separate children)

  // Unsafe Rules
  if (
    classA === "function logic modification" &&
    classB === "function logic modification"
  )
    return false;
  if (
    classA === "hook dependency change" &&
    classB === "hook dependency change"
  )
    return false;
  if (classA === "prop modification" && classB === "prop modification")
    return true; // assuming different props or optimistic merge

  // Default block for unhandled overlapping changes
  return false;
}
