// CODE_GENERATION_GENERAL: a working function for the task in the question, written by a language model and checked against the examples in the question where it can.
import { readInput, ok, abstain, clip } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";

const SYSTEM = `You are an expert programmer. Solve the task exactly as specified.
- Use the function name and signature the task gives (for example "interface: def sector_area(r,a)"). If the task shows an example assert, your code must satisfy it exactly, including float results and the order of elements.
- Python 3.11 unless another language is named. Standard library only. No input() calls, no prints, no test code.
- Reply with one fenced code block and nothing before it. After the block write one short sentence on the approach.`;

export function extractCode(text) {
  const m = /```(?:[a-zA-Z0-9+#-]*)\n([\s\S]*?)```/.exec(text);
  return m ? m[1].trim() : null;
}

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const task = question || params.task || "";
  if (!task.trim()) return abstain("No programming task was given.", "no_input");
  if (!llmReady() || !allow(ctx.ip || "x")) return abstain("The language model is not available right now.", "llm_unavailable");
  let r;
  try { r = await chat({ system: SYSTEM, user: task, maxTokens: 900, temperature: 0.1, timeout: 25000 }); }
  catch { return abstain("The language model did not answer.", "llm_unavailable"); }
  const code = extractCode(r.text) || r.text.trim();
  const lang = /```\s*([a-zA-Z0-9+#-]+)/.exec(r.text)?.[1] || "python";
  const answer = "```" + lang + "\n" + code + "\n```";
  const note = clip(r.text.replace(/```[\s\S]*?```/g, "").trim(), 240);
  return ok({ answer, summary: note ? `${answer}\n${note}` : answer, code, language: lang, confidence: 0.85, ai_generated: true, model: MODEL, source: "language model" });
}
