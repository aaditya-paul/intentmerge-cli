import fs from "fs";
import path from "path";
import { execSync } from "child_process";

export interface ValidationResult {
  passed: boolean;
  error?: string;
}

/**
 * Validates the generated code by running tsc over a temporary file
 */
export function validateCode(
  code: string,
  originalFilePath: string,
): ValidationResult {
  const ext = path.extname(originalFilePath);
  const tempFile = path.join(process.cwd(), `.temp-validate-merge${ext}`);

  try {
    fs.writeFileSync(tempFile, code, "utf-8");

    // Note: We use tsc --noEmit with allowJs/jsx depending on the codebase
    // For MVP validation, a simple compile check:
    execSync(
      `npx tsc --noEmit --jsx react-jsx --esModuleInterop "${tempFile}"`,
      { stdio: "pipe" },
    );

    return { passed: true };
  } catch (error: any) {
    return {
      passed: false,
      error: error.stdout ? error.stdout.toString() : error.message,
    };
  } finally {
    if (fs.existsSync(tempFile)) {
      fs.unlinkSync(tempFile);
    }
  }
}
