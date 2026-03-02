import { parseCode } from "../src/parser";
import { diffAst } from "../src/diff";
import { classifyChanges } from "../src/classifier";
import { resolveConflicts } from "../src/resolver";

describe("IntentMerge Conflict Resolution", () => {
  function testMerge(base: string, branchA: string, branchB: string) {
    const baseAst = parseCode(base).ast;
    const aAst = parseCode(branchA).ast;
    const bAst = parseCode(branchB).ast;

    const changesA = diffAst(baseAst, aAst);
    const changesB = diffAst(baseAst, bAst);

    const classifiedA = classifyChanges(changesA.changes);
    const classifiedB = classifyChanges(changesB.changes);

    return resolveConflicts(classifiedA, classifiedB);
  }

  it("Safe: Rename vs logic change", () => {
    const base = `const x = 1; function foo() { return x; }`;
    const branchA = `const y = 1; function foo() { return y; }`; // Rename
    const branchB = `const x = 1; function foo() { return x + 1; }`; // Logic change

    const resolution = testMerge(base, branchA, branchB);

    // In our simplified MVP logic, rename + logic might not perfectly auto-patch AST out-of-the-box
    // but the *resolution type* should be 'auto-safe' based on the conflict rules.
    expect(resolution.resolutionType).toBe("auto-safe");
    expect(resolution.conflicts.length).toBe(0);
  });

  it("Safe: JSX Prop merge addition", () => {
    const base = `<Widget title="Base" />`;
    const branchA = `<Widget title="Base" color="red" />`;
    const branchB = `<Widget title="Base" size="large" />`;

    // Note: Due to Babel parsing JSX as a file, wrap it or use Fragment if needed,
    // though the parser plugin `jsx` should handle expressions.
    const res = testMerge(base, branchA, branchB);

    // Adding different props is auto-safe
    expect(res.resolutionType).toBe("auto-safe");
  });

  it("Unsafe: hook dependency change conflict", () => {
    const base = `useEffect(() => { doThing(); }, [depA]);`;
    const branchA = `useEffect(() => { doThing(); }, [depA, depB]);`;
    const branchB = `useEffect(() => { doThing(); }, [depA, depC]);`;

    const res = testMerge(base, branchA, branchB);

    // Hook dependency changes by both are unsafe
    expect(res.resolutionType).toBe("manual-required");
    expect(res.conflicts.length).toBeGreaterThan(0);
  });

  it("Unsafe: Same function logic modified differently", () => {
    const base = `function fetch() { return url; }`;
    const branchA = `function fetch() { return url + '?q=1'; }`;
    const branchB = `function fetch() { return url + '#top'; }`;

    const res = testMerge(base, branchA, branchB);
    expect(res.resolutionType).toBe("manual-required");
  });

  it("Safe: Formatting vs Logic", () => {
    // Base formatting
    const base = `function foo() { return 1; }`;
    // Branch A just added newlines (whitespace noise that AST generator strips)
    const branchA = `function foo() {\n  return 1;\n}`;
    // Branch B changed logic
    const branchB = `function foo() { return 2; }`;

    const res = testMerge(base, branchA, branchB);
    expect(res.resolutionType).toBe("auto-safe");
    // We expect branch A has 0 actual AST changes due to normalization,
    // and branch B has 1. Thus, no conflict.
    expect(res.conflicts.length).toBe(0);
  });
});
