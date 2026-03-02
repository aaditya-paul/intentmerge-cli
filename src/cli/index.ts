#!/usr/bin/env node

import { Command } from "commander";
import fs from "fs";
import path from "path";
import prettier from "prettier";

import { parseCode } from "../parser";
import { diffAst } from "../diff";
import { classifyChanges } from "../classifier";
import { resolveConflicts } from "../resolver";
import { applyAndGenerate } from "../generator";
import { validateCode } from "../validator";

const program = new Command();

program
  .name("intentmerge")
  .description("Deterministic semantic merge resolution for TypeScript files")
  .version("1.0.0");

program
  .command("resolve")
  .description("Resolve a merge conflict between two branches against a base")
  .requiredOption("-b, --base <file>", "Base file path")
  .requiredOption("-a, --branchA <file>", "Branch A file path")
  .requiredOption("-c, --branchB <file>", "Branch B file path")
  .requiredOption(
    "-o, --output <file>",
    "Output file path (defaults to branch A if not provided)",
  )
  .action(async (options) => {
    try {
      const { base, branchA, branchB, output } = options;

      const baseCode = fs.readFileSync(path.resolve(base), "utf-8");
      const branchACode = fs.readFileSync(path.resolve(branchA), "utf-8");
      const branchBCode = fs.readFileSync(path.resolve(branchB), "utf-8");

      const isTsx = base.endsWith(".tsx");

      console.log("Parsing ASTs...");
      const baseAst = parseCode(baseCode, isTsx);
      const aAst = parseCode(branchACode, isTsx);
      const bAst = parseCode(branchBCode, isTsx);

      console.log("Diffing base to Branch A...");
      const changesA = diffAst(baseAst.ast, aAst.ast);
      console.log("Diffing base to Branch B...");
      const changesB = diffAst(baseAst.ast, bAst.ast);

      console.log("Classifying differences...");
      const classifiedA = classifyChanges(changesA.changes);
      const classifiedB = classifyChanges(changesB.changes);

      console.log("Resolving conflicts...");
      const resolution = resolveConflicts(classifiedA, classifiedB);

      console.log("\n================ RESOLUTION SUMMARY ================");
      console.log(`Confidence Score: ${resolution.confidenceScore}%`);
      console.log(`Resolution Type:  ${resolution.resolutionType}`);
      console.log(`Safe Changes:     ${resolution.safeChangesToApply.length}`);
      console.log(`Unresolved/Conflicts: ${resolution.conflicts.length}`);

      resolution.conflicts.forEach((c) => {
        console.log(`  - conflict at path: ${c.path}`);
        console.log(`    A: ${c.changeA.classification}`);
        console.log(`    B: ${c.changeB.classification}`);
      });
      console.log("====================================================\n");

      if (resolution.resolutionType === "manual-required") {
        console.warn(
          "⚠️ Manual conflict resolution required. Cannot auto-merge.",
        );
        process.exit(1);
      }

      console.log("Applying safe changes & Generating code...");
      const patchResult = applyAndGenerate(
        baseAst.ast,
        resolution.safeChangesToApply,
      );

      console.log("Validating output TS code...");
      const outPath = path.resolve(output || branchA);

      const validation = validateCode(patchResult.code, outPath);
      if (!validation.passed) {
        console.error(
          "❌ Validation failed! The merged code did not pass TypeScript checks.",
        );
        console.error(validation.error);
        process.exit(1);
      }

      console.log("✅ Validation passed. Writing resolved file to:", outPath);
      // Detect parser from extension
      const ext = path.extname(outPath);

      const parserMap: Record<string, prettier.BuiltInParserName> = {
        ".ts": "typescript",
        ".tsx": "typescript",
        ".js": "babel",
        ".jsx": "babel",
        ".json": "json",
        ".css": "css",
        ".html": "html",
      };

      const parser = parserMap[ext] || "babel";

      // Load project prettier config if exists
      const config = await prettier.resolveConfig(process.cwd());

      const formatted = await prettier.format(patchResult.code, {
        ...config,
        parser,
      });
      fs.writeFileSync(outPath, formatted, "utf-8");
    } catch (err: any) {
      console.error("An error occurred during semantic merge:", err.message);
      process.exit(1);
    }
  });

program.parse(process.argv);
