# IntentMerge: Deterministic Semantic Merge Resolution

**IntentMerge** is a production-grade, AST-based CLI tool designed to replace Git's standard line-based merge conflict resolution for TypeScript and React (JSX/TSX) projects.

Traditional Git merging operates on raw text lines. If two developers modify the same line—even if one only added formatting and the other changed logic—Git flags a conflict. IntentMerge fixes this by understanding the _semantic intent_ of the code.

By parsing code into an **Abstract Syntax Tree (AST)**, compiling the structural diffs, and applying deterministic resolution rules, IntentMerge guarantees safe automerges and highlights exactly why a conflict is dangerous.

---

## 🎯 Core Philosophy & Key Features

1. **AST-Based Understanding**: We don't compare strings; we compare tree nodes. A change in indentation or trailing commas literally doesn't exist to IntentMerge's diffing engine.
2. **Intent Classification**: We categorize changes. Did the developer rename a variable? Add a JSX prop? Modify a hook dependency array? Each receives a specific label (e.g., `rename`, `hook dependency change`).
3. **Deterministic Auto-Merge**: Safe intersections (like developer A adding a prop `<Button size="lg" />`, and developer B adding a prop `<Button color="red" />`) are mathematically and deterministically merged.
4. **Validation-First**: _No silent logic corruption._ Every successful AST merge is written to disk and immediately checked using `tsc --noEmit`. If TypeScript compilation fails, the merge is rolled back to manual intervention.
5. **No Core LLM Hallucinations**: Resolution logic is strictly programmatic. LLMs are never used to force an uncontrolled code mutation.

---

## 🧱 Architecture Deep Dive

IntentMerge operates through a 6-stage pipeline:

### 1. Parser Wrapper (`src/parser/index.ts`)

We use `@babel/parser` to ingest the base file and the two divergent branches (A and B).

- **Format Normalization**: We strip `loc`, `start`, `end`, and `extra` properties from the Babel AST. This ensures that formatting noise (spaces, line-breaks) is completely ignored during deep equality comparisons.

### 2. Diff Engine (`src/diff/index.ts`)

A recursive tree traversal compares the normalized base AST against versions A and B.

- It produces a unified `AstChange` interface containing `{ nodeType, path, changeType: 'added' | 'removed' | 'modified', baseNode, branchNode }`.
- Note: The MVP currently relies on indexing for arrays without clear unique identifiers.

### 3. Change Classifier (`src/classifier/index.ts`)

Transforms raw node differences into semantic human-readable intents (`ChangeClass`).

- Maps `JSXAttribute` changes to `prop modification`.
- Maps modification of `useEffect` arguments to `hook dependency change`.
- Maps `Identifier` node replacements to `rename`.
- Maps binary, logical, and execution blocks to `function logic modification`.

### 4. Conflict Resolver (`src/resolver/index.ts`)

The intelligence core. It iterates over overlapping change paths and applies a strict safety matrix:

- ✅ **Safe (Auto-merge):** `rename` vs `function logic modification`.
- ✅ **Safe (Auto-merge):** `formatting` vs _anything_.
- ✅ **Safe (Auto-merge):** Mutating entirely different JSX props on the same element.
- ❌ **Unsafe (Manual):** `function logic modification` vs `function logic modification` (both branches changed the inner workings of the exact same function differently).
- ❌ **Unsafe (Manual):** `hook dependency change` vs `hook dependency change`.

It outputs a `Result` containing a `confidenceScore` and a boolean `resolutionType: 'auto-safe' | 'manual-required'`.

### 5. Code Patch Generator (`src/generator/index.ts`)

If the merge is `auto-safe`, the Generator applies the safely isolated A and B AST modifications back onto the base AST tree. It then uses `@babel/generator` to emit clean, minified TypeScript code.
Since Babel generator output can be aggressively dense, we pipe the result through **Prettier** to restore standard developer formatting.

### 6. Validation Engine (`src/validator/index.ts`)

The formatted code is written to a hidden temporary file (`.temp-validate-merge.tsx`). We spawn a child process running `npx tsc --noEmit` against it.

- If it passes: The resolution is finalized and written to the output destination.
- If it fails: The CLI throws a strict validation error and alerts the developer.

---

## 🚀 Getting Started

### Installation

Clone the repository and install dependencies:

```bash
git clone <repo>
cd intentmerge
npm install
npm run build
npm link
```

_Note: `npm link` allows you to run the `intentmerge` command globally in your terminal._

### Usage

Use the CLI to resolve a 3-way conflict. Provide the common ancestor (`--base`), your current branch (`--branchA`), the incoming branch (`--branchB`), and where you want the successfully merged file to go (`--output`).

```bash
npx intentmerge resolve -b base.tsx -a branchA.tsx -c branchB.tsx -o output.tsx
```

Or if installed globally via `npm link`:

```bash
intentmerge resolve -b base.tsx -a branchA.tsx -c branchB.tsx -o output.tsx
```

#### CLI Output Example

```text
Parsing ASTs...
Diffing base to Branch A...
Diffing base to Branch B...
Classifying differences...
Resolving conflicts...

================ RESOLUTION SUMMARY ================
Confidence Score: 100%
Resolution Type:  auto-safe
Safe Changes:     2
Unresolved/Conflicts: 0
====================================================

Applying safe changes & Generating code...
Validating output TS code...
✅ Validation passed. Writing resolved file to: /path/to/output.tsx
```

---

## 🧪 Testing

The resolution matrix and Diffing engine are heavily unit-tested.

1. **Unit tests**: Test suite covering isolated classifications and mock resolution matrices (e.g. asserting that Renames merge with Logic, but overlapping Logic mutations throw conflicts).

```bash
npm test
```

2. **E2E Mock Testing**: You can test the actual CLI behavior by running the script against the provided `mock` files in the repository root:

```bash
intentmerge resolve -b mock-base.tsx -a mock-a.tsx -c mock-b.tsx -o res.tsx
```

---

## ⚠️ Known MVP Limitations & Safety Boundaries

This is a Minimum Viable Product demonstrating programmatic semantic intent.

- **Array matching**: Complex structural additions/removals requiring parent context tracking (e.g., adding a JSX child in the middle of a list of children without a strict ID) currently fall back to index matching which can be noisy. This is flagged in logs.
- **Cross-File Resolution**: IntentMerge currently analyzes isolated, single files. Cross-file refactor dependencies (e.g. changing an exported Type in `A.ts` and referencing it in `B.ts`) are left to standard integration checks.
- **CSS**: Does not support CSS/SCSS module merging.

## 🧠 Future Roadmap

1. **AI Advisory Mode**: The ultimate integration of LLMs. If `resolutionType === 'manual-required'`, we can send the classified JSON diff (e.g. "Branch A did _this intent_, Branch B did _this intent_") to an LLM to generate an explanation and proposed patch file, vastly reducing cognitive load for manual fixes.
2. **Abstract Object ID mapping**: Enhancing the Diff engine to recognize React `key` props and AST `id` declarations to completely ignore array index shifts during diffing.
