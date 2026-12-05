// Answers that combine facts computed by code with domain knowledge from the language model.
import { ok, abstain, clip } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";

const SYSTEM = (domain) => `You are an expert in ${domain}. Answer the user's question directly and precisely.
- FACTS below were fetched or computed by code and are correct. Use them exactly and never contradict them.
- Use established domain knowledge for the parts of the question the facts do not cover. State the mechanism or rule that makes the answer true.
- Lead with the answer in one or two sentences, then give the key supporting points. Name concrete numbers, standards, fields or steps. Never open with a disclaimer.
- If a figure cannot be known from the facts or from stable knowledge, say exactly which input is needed instead of guessing.
- At most 130 words. Plain text, no headings.`;

export async function compose({ domain, question, facts = [], ctx = {}, maxTokens = 420 }) {
  if (!llmReady() || !allow(ctx.ip || "x")) return null;
  try {
    const r = await chat({ system: SYSTEM(domain), user: `Question: ${question}\n\nFACTS:\n${facts.length ? facts.map((f) => "- " + f).join("\n") : "(none)"}`, maxTokens, temperature: 0.2, timeout: 25000 });
    return r.text.trim();
  } catch { return null; }
}

// Wrap a composed answer in the standard response.
export function composed(text, extra = {}) {
  return ok({ answer: text, summary: text, confidence: 0.8, ai_generated: true, model: MODEL, source: "computed facts and a language model", ...extra });
}
