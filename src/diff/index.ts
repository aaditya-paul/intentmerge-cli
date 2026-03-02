import * as t from "@babel/types";

export type ChangeType = "added" | "removed" | "modified";

export interface AstChange {
  nodeType: string;
  path: string; // A string path representing the hierarchical location (e.g., "Program.body[0].FunctionDeclaration[id=foo]")
  changeType: ChangeType;
  baseNode?: any;
  branchNode?: any;
  metadata?: Record<string, any>;
}

export interface DiffResult {
  changes: AstChange[];
}

/**
 * Compares two ASTs and returns an array of structured changes.
 * This is a simplified diff engine for MVP purposes.
 */
export function diffAst(baseAst: t.Node, branchAst: t.Node): DiffResult {
  const changes: AstChange[] = [];

  // MVP Strategy for diffing top-level declarations
  // React components and TypeScript files usually have imports, interfaces, and functions at the root.
  // We'll focus on diffing Program body. This can be extended to deep diffing for block statements.
  if (t.isFile(baseAst) && t.isFile(branchAst)) {
    diffNodes(baseAst.program, branchAst.program, "Program", changes);
  } else {
    diffNodes(baseAst, branchAst, baseAst.type, changes);
  }

  return { changes };
}

function diffNodes(
  baseNode: any,
  branchNode: any,
  currentPath: string,
  changes: AstChange[],
) {
  if (baseNode === branchNode) return;

  if (!baseNode && branchNode) {
    changes.push({
      nodeType: branchNode.type || "Unknown",
      path: currentPath,
      changeType: "added",
      branchNode,
    });
    return;
  }

  if (baseNode && !branchNode) {
    changes.push({
      nodeType: baseNode.type || "Unknown",
      path: currentPath,
      changeType: "removed",
      baseNode,
    });
    return;
  }

  if (baseNode.type !== branchNode.type) {
    changes.push({
      nodeType: baseNode.type,
      path: currentPath,
      changeType: "modified",
      baseNode,
      branchNode,
    });
    return;
  }

  // Same type, let's deep compare based on AST node structure
  const keys = new Set([...Object.keys(baseNode), ...Object.keys(branchNode)]);
  keys.delete("type");

  let isModified = false;
  const childBase: Record<string, any> = {};
  const childBranch: Record<string, any> = {};

  for (const key of keys) {
    const valBase = baseNode[key];
    const valBranch = branchNode[key];

    // Simple equality for primitives
    if (typeof valBase !== "object" && typeof valBranch !== "object") {
      if (valBase !== valBranch) {
        isModified = true;
      }
    } else if (Array.isArray(valBase) || Array.isArray(valBranch)) {
      // Very crude array diffing: just compare length for MVP or delegate
      // Ideally we try to match items by some identifier (like id.name)
      diffArrays(
        valBase || [],
        valBranch || [],
        `${currentPath}.${key}`,
        changes,
        baseNode.type,
      );
    } else {
      // Object (child node) diff
      if (valBase || valBranch) {
        diffNodes(valBase, valBranch, `${currentPath}.${key}`, changes);
      }
    }
  }

  if (isModified) {
    changes.push({
      nodeType: baseNode.type,
      path: currentPath,
      changeType: "modified",
      baseNode,
      branchNode,
    });
  }
}

function extractNodeId(node: any): string | null {
  if (node && node.type) {
    if (node.id && node.id.name) return node.id.name;
    if (node.key && node.key.name) return node.key.name;
    if (node.local && node.local.name) return node.local.name;
    // JSX Element identification for props/children is harder, for MVP just return index or element name
    if (t.isJSXElement(node) && t.isJSXIdentifier(node.openingElement.name)) {
      return node.openingElement.name.name;
    }
  }
  return null;
}

function diffArrays(
  baseArr: any[],
  branchArr: any[],
  currentPath: string,
  changes: AstChange[],
  parentType: string,
) {
  // Try to match by ID
  const baseMap = new Map<string, any>();
  const branchMap = new Map<string, any>();
  const unmappedBase: any[] = [];
  const unmappedBranch: any[] = [];

  baseArr.forEach((item, index) => {
    const id = extractNodeId(item);
    if (id) baseMap.set(id, item);
    else unmappedBase.push({ item, index });
  });

  branchArr.forEach((item, index) => {
    const id = extractNodeId(item);
    if (id) branchMap.set(id, item);
    else unmappedBranch.push({ item, index });
  });

  // Diff mapped items
  for (const [id, baseItem] of baseMap.entries()) {
    const branchItem = branchMap.get(id);
    if (branchItem) {
      diffNodes(baseItem, branchItem, `${currentPath}[id=${id}]`, changes);
    } else {
      changes.push({
        nodeType: baseItem.type,
        path: `${currentPath}[id=${id}]`,
        changeType: "removed",
        baseNode: baseItem,
      });
    }
  }

  for (const [id, branchItem] of branchMap.entries()) {
    if (!baseMap.has(id)) {
      changes.push({
        nodeType: branchItem.type,
        path: `${currentPath}[id=${id}]`,
        changeType: "added",
        branchNode: branchItem,
      });
    }
  }

  // For unmapped items (like anonymous functions, JSX children, or array elements without clear IDs)
  // MVP simplistic diff: compare by index. If lengths differ, it might report noisy modifications/additions.
  const maxLen = Math.max(unmappedBase.length, unmappedBranch.length);
  for (let i = 0; i < maxLen; i++) {
    const bItem = unmappedBase[i]?.item;
    const brItem = unmappedBranch[i]?.item;
    const bIndex = unmappedBase[i]?.index ?? i;

    if (bItem && brItem) {
      diffNodes(bItem, brItem, `${currentPath}[${bIndex}]`, changes);
    } else if (bItem) {
      changes.push({
        nodeType: bItem.type,
        path: `${currentPath}[${bIndex}]`,
        changeType: "removed",
        baseNode: bItem,
      });
    } else if (brItem) {
      changes.push({
        nodeType: brItem.type,
        path: `${currentPath}[${i}]`, // Using i since no base index
        changeType: "added",
        branchNode: brItem,
      });
    }
  }
}
