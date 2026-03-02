import http from "http";
import https from "https";
import { ClassifiedChange } from "../classifier";

export type LLMProvider = "gemini" | "groq" | "local" | "none";

interface ConflictInfo {
  path: string;
  classificationA: string;
  classificationB: string;
}

export interface LLMAdvisory {
  provider: LLMProvider;
  advice: string;
}

// ─── Provider detection ────────────────────────────────────────────────────

export async function detectAvailableProvider(): Promise<LLMProvider> {
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (geminiKey) return "gemini";

  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) return "groq";

  const localReachable = await checkLocalLLM();
  if (localReachable) return "local";

  return "none";
}

function checkLocalLLM(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(
      { hostname: "localhost", port: 11434, path: "/api/tags", timeout: 2000 },
      (res) => resolve(res.statusCode === 200),
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

// ─── Build the advisory prompt ─────────────────────────────────────────────

function buildPrompt(
  baseCode: string,
  branchACode: string,
  branchBCode: string,
  conflicts: ConflictInfo[],
): string {
  const conflictList = conflicts
    .map(
      (c, i) =>
        `  ${i + 1}. Path: \`${c.path}\`\n     Branch A intent: ${c.classificationA}\n     Branch B intent: ${c.classificationB}`,
    )
    .join("\n");

  return `You are an expert TypeScript/React code reviewer helping resolve a 3-way merge conflict.

The automatic merge tool detected ${conflicts.length} conflict(s) that require manual resolution:
${conflictList}

Here are the three versions of the file:

--- BASE (common ancestor) ---
${baseCode}

--- BRANCH A ---
${branchACode}

--- BRANCH B ---
${branchBCode}

Please:
1. Explain each conflict in plain English — what did each developer intend?
2. Suggest how to resolve each conflict (which change to keep, how to combine them, or what the developer should decide).
3. Provide a proposed merged version of the code.

Be concise and developer-friendly.`;
}

// ─── Gemini ───────────────────────────────────────────────────────────────

async function askGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY!;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            resolve(
              json.candidates?.[0]?.content?.parts?.[0]?.text ??
                "No response from Gemini.",
            );
          } catch {
            reject(new Error("Failed to parse Gemini response"));
          }
        });
      },
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

// ─── Groq ─────────────────────────────────────────────────────────────────

async function askGroq(prompt: string): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY!;
  const body = JSON.stringify({
    model: "llama-3.3-70b-versatile",
    messages: [{ role: "user", content: prompt }],
    max_tokens: 2048,
  });

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: "api.groq.com",
        path: "/openai/v1/chat/completions",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            resolve(
              json.choices?.[0]?.message?.content ?? "No response from Groq.",
            );
          } catch {
            reject(new Error("Failed to parse Groq response"));
          }
        });
      },
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

// ─── Local LLM (Ollama) ───────────────────────────────────────────────────

/** Fetch the first locally installed model from Ollama's model registry. */
function getLocalModel(): Promise<string | null> {
  return new Promise((resolve) => {
    const req = http.get(
      { hostname: "localhost", port: 11434, path: "/api/tags", timeout: 3000 },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            // Prefer env override, then first installed model
            const envModel = process.env.LOCAL_LLM_MODEL;
            const models: string[] = (json.models ?? []).map(
              (m: any) => m.name as string,
            );
            if (envModel && models.includes(envModel)) return resolve(envModel);
            if (
              envModel &&
              models.some((m) => m.startsWith(envModel.split(":")[0]))
            ) {
              return resolve(
                models.find((m) => m.startsWith(envModel.split(":")[0]))!,
              );
            }
            resolve(models[0] ?? null); // first available model
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.on("error", () => resolve(null));
    req.on("timeout", () => {
      req.destroy();
      resolve(null);
    });
  });
}

async function askLocalLLM(prompt: string): Promise<string> {
  const model = await getLocalModel();

  if (!model) {
    return (
      "No Ollama models found. Pull a model first:\n" +
      "  ollama pull llama3\n" +
      "  ollama pull mistral\n" +
      "Then retry."
    );
  }

  console.log(`  (using local model: ${model})`);

  const body = JSON.stringify({ model, prompt, stream: false });

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: "localhost",
        port: 11434,
        path: "/api/generate",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          try {
            const json = JSON.parse(data);
            const text = json.response as string | undefined;
            if (!text || text.trim() === "") {
              // Surface Ollama error if present
              const errMsg =
                json.error ?? json.message ?? "Empty response from Ollama.";
              resolve(
                `⚠️ Ollama returned no text (model: ${model}).\nOllama says: ${errMsg}`,
              );
            } else {
              resolve(text);
            }
          } catch {
            reject(
              new Error(
                `Failed to parse Ollama response:\n${data.slice(0, 300)}`,
              ),
            );
          }
        });
      },
    );
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

// ─── Main export ──────────────────────────────────────────────────────────

export async function getAdvisory(
  baseCode: string,
  branchACode: string,
  branchBCode: string,
  conflicts: Array<{
    path: string;
    changeA: ClassifiedChange;
    changeB: ClassifiedChange;
  }>,
): Promise<LLMAdvisory> {
  const provider = await detectAvailableProvider();

  if (provider === "none") {
    return {
      provider: "none",
      advice:
        "No LLM provider available. Set GEMINI_API_KEY, GROQ_API_KEY, or run a local Ollama instance on port 11434.",
    };
  }

  const conflictInfo: ConflictInfo[] = conflicts.map((c) => ({
    path: c.path,
    classificationA: c.changeA.classification,
    classificationB: c.changeB.classification,
  }));

  const prompt = buildPrompt(baseCode, branchACode, branchBCode, conflictInfo);

  let advice: string;
  switch (provider) {
    case "gemini":
      advice = await askGemini(prompt);
      break;
    case "groq":
      advice = await askGroq(prompt);
      break;
    case "local":
      advice = await askLocalLLM(prompt);
      break;
    default:
      advice = "No provider selected.";
  }

  return { provider, advice };
}
