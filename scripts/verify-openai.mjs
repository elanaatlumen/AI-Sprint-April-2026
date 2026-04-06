#!/usr/bin/env node
/**
 * Verifies OpenAI connectivity using OPENAI_API_KEY (and optional OPENAI_MODEL)
 * loaded from a .dev.vars file.
 *
 * Usage:
 *   node scripts/verify-openai.mjs
 *   node scripts/verify-openai.mjs path/to/.dev.vars
 *
 * Or set DEV_VARS_PATH to the file path.
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const DEFAULT_DEV_VARS_CANDIDATES = [
  process.env.DEV_VARS_PATH,
  path.join(process.cwd(), ".dev.vars"),
  path.join(process.cwd(), "..", ".dev.vars"),
].filter(Boolean);

function parseDevVars(contents) {
  const out = {};
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    out[key] = value;
  }
  return out;
}

function loadDevVars() {
  const fromArg = process.argv[2];
  const candidates = fromArg
    ? [path.resolve(fromArg)]
    : DEFAULT_DEV_VARS_CANDIDATES;

  for (const p of candidates) {
    if (p && existsSync(p)) {
      const raw = readFileSync(p, "utf8");
      return { path: p, vars: parseDevVars(raw) };
    }
  }

  console.error(
    "Could not find .dev.vars. Tried:\n",
    candidates.map((c) => `  - ${c}`).join("\n"),
  );
  process.exit(1);
}

async function checkModelsList(apiKey) {
  const res = await fetch("https://api.openai.com/v1/models", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  const bodyText = await res.text();
  let body;
  try {
    body = JSON.parse(bodyText);
  } catch {
    body = { raw: bodyText };
  }

  return { ok: res.ok, status: res.status, body };
}

async function checkChatCompletion(apiKey, model) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: "Reply with exactly: ok" }],
      max_tokens: 16,
    }),
  });

  const bodyText = await res.text();
  let body;
  try {
    body = JSON.parse(bodyText);
  } catch {
    body = { raw: bodyText };
  }

  return { ok: res.ok, status: res.status, body };
}

function explainFailure(status, body) {
  const err = body?.error;
  const code = err?.code ?? err?.type;
  const msg = err?.message ?? JSON.stringify(body).slice(0, 200);

  const lines = [`HTTP ${status}`, code ? `Code: ${code}` : null, msg]
    .filter(Boolean)
    .join("\n");

  if (status === 401) {
    return { summary: "Invalid or revoked API key.", detail: lines };
  }
  if (status === 403) {
    return {
      summary: "Access forbidden — key may be restricted for this operation or org.",
      detail: lines,
    };
  }
  // OpenAI often returns 429 for both rate limits and exhausted quota
  if (code === "insufficient_quota" || /quota|billing/i.test(msg)) {
    return {
      summary:
        "Billing / quota — key authenticated but usage is blocked until quota or billing is addressed.",
      detail: lines,
    };
  }
  if (status === 429) {
    return {
      summary: "Rate limited — try again later.",
      detail: lines,
    };
  }
  if (status === 402) {
    return {
      summary: "Billing / payment issue — check your OpenAI account.",
      detail: lines,
    };
  }
  return { summary: "Request failed.", detail: lines };
}

async function main() {
  const existing = process.env.OPENAI_API_KEY;
  let keySource = "process.env.OPENAI_API_KEY";
  let model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

  if (!existing) {
    const { path: devVarsPath, vars } = loadDevVars();
    keySource = devVarsPath;
    process.env.OPENAI_API_KEY = vars.OPENAI_API_KEY;
    if (vars.OPENAI_MODEL) model = vars.OPENAI_MODEL;
  } else if (process.env.OPENAI_MODEL) {
    model = process.env.OPENAI_MODEL;
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    console.error("OPENAI_API_KEY is missing in .dev.vars and environment.");
    process.exit(1);
  }

  console.log(`Key source: ${keySource}`);
  console.log(`Model (chat check): ${model}\n`);

  console.log("1) GET /v1/models — authentication & account access");
  const models = await checkModelsList(apiKey);
  if (!models.ok) {
    const { summary, detail } = explainFailure(models.status, models.body);
    console.error(`   FAIL — ${summary}`);
    console.error(detail);
    process.exit(1);
  }
  const count = models.body?.data?.length;
  console.log(
    `   OK — received model list${typeof count === "number" ? ` (${count} entries)` : ""}.`,
  );

  console.log("\n2) POST /v1/chat/completions — inference / usage (minimal tokens)");
  const chat = await checkChatCompletion(apiKey, model);
  if (!chat.ok) {
    const { summary, detail } = explainFailure(chat.status, chat.body);
    console.error(`   FAIL — ${summary}`);
    console.error(detail);
    process.exit(1);
  }

  const text =
    chat.body?.choices?.[0]?.message?.content?.trim() ?? "(no content)";
  console.log(`   OK — completion: ${JSON.stringify(text)}`);

  console.log("\nAll checks passed. Key authenticates, listing works, and chat completion succeeded.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
