#!/usr/bin/env node
/**
 * Antigravity SessionStart hook: passively surfaces durable docs/ knowledge
 * and open GitHub Issues without blocking or enforcing rigid steps.
 */

import { existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const MAX_ITEMS_PER_BUCKET = 10;
const GH_TIMEOUT_MS = 2500;

async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8").trim();
}

function listMarkdownFiles(dirPath) {
  if (!existsSync(dirPath)) return [];
  try {
    return readdirSync(dirPath, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}

function formatFileList(prefix, files) {
  if (files.length === 0) return null;
  const shown = files.slice(0, MAX_ITEMS_PER_BUCKET).map((f) => `${prefix}/${f}`);
  const extra = files.length > MAX_ITEMS_PER_BUCKET ? ` (+${files.length - MAX_ITEMS_PER_BUCKET} more)` : "";
  return `${shown.join(", ")}${extra}`;
}

function getOpenGitHubIssues(cwd) {
  if (!existsSync(join(cwd, ".git"))) return [];
  try {
    const raw = execFileSync(
      "gh",
      ["issue", "list", "--state", "open", "--limit", "10", "--json", "number,title,labels"],
      {
        cwd,
        timeout: GH_TIMEOUT_MS,
        stdio: ["ignore", "pipe", "ignore"],
        encoding: "utf8",
      }
    );
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function main() {
  let payload = {};
  try {
    const rawInput = await readStdin();
    if (rawInput) payload = JSON.parse(rawInput);
  } catch {
    // Ignore malformed stdin and fall back to process.cwd().
  }

  const workspaceRoot = payload.cwd || payload.workspacePaths?.[0] || process.cwd();
  const lines = [];

  const hasGlossary = existsSync(join(workspaceRoot, "docs", "glossary.md"));
  const hasProductContext = existsSync(join(workspaceRoot, "docs", "product-context.md"));
  const adrs = listMarkdownFiles(join(workspaceRoot, "docs", "adr"));
  const features = listMarkdownFiles(join(workspaceRoot, "docs", "features"));
  const research = listMarkdownFiles(join(workspaceRoot, "docs", "research"));

  const docLines = [];
  if (hasGlossary) docLines.push("- Glossary: docs/glossary.md");
  if (hasProductContext) docLines.push("- Product context: docs/product-context.md");
  const adrLine = formatFileList("docs/adr", adrs);
  if (adrLine) docLines.push(`- ADRs: ${adrLine}`);
  const featureLine = formatFileList("docs/features", features);
  if (featureLine) docLines.push(`- Features: ${featureLine}`);
  const researchLine = formatFileList("docs/research", research);
  if (researchLine) docLines.push(`- Research: ${researchLine}`);

  if (docLines.length > 0) {
    lines.push("Durable knowledge in this repo (read only what is relevant to the current task):");
    lines.push(...docLines);
  }

  const issues = getOpenGitHubIssues(workspaceRoot);
  if (issues.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("Open GitHub Issues:");
    for (const issue of issues) {
      const labelNames = (issue.labels || []).map((l) => l.name).filter(Boolean);
      const labelSuffix = labelNames.length > 0 ? ` [${labelNames.join(", ")}]` : "";
      lines.push(`- #${issue.number} ${issue.title}${labelSuffix}`);
    }
  }

  if (lines.length === 0) {
    process.stdout.write("{}\n");
    return;
  }

  const output = {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: `[Workspace Knowledge Radar]\n${lines.join("\n")}`,
        },
      },
    ],
  };

  process.stdout.write(`${JSON.stringify(output)}\n`);
}

main().catch(() => {
  // Never fail a session startup due to a radar error.
  process.stdout.write("{}\n");
});
