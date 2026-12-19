#!/usr/bin/env node
// Zero-dependency validator for the I Do Crew plugin across Claude,
// ChatGPT / OpenAI Agent Plugin, Gemini CLI, and Antigravity.
// Usage: node scripts/validate-plugins.mjs

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MCP_URL = 'https://idocrew-connectors-85059751688.us-east1.run.app/api/mcp';
const VERSION = '1.1.0';
const NAME = 'idocrew';
const DISPLAY_NAME = 'I Do Crew';
const AUTHOR = { name: 'King of the Curve', url: 'https://idocrew3.web.app' };
const HOMEPAGE = 'https://idocrew-connectors-85059751688.us-east1.run.app/connectors';
const ANTIGRAVITY_KEYS = [
  'name', 'displayName', 'version', 'description', 'logo', 'suggestedPrompts', 'author', 'homepage',
];
const MIDDLE_DOT = '\u00B7';

// Defensive hedging and AI-isms banned from user-facing copy (.md and .json).
const BANNED_PHRASES = [
  'as an ai', 'language model', 'i\'m just', 'please note', 'it\'s important to note',
  'it is important to note', 'unfortunately', 'we apologize', 'sorry', 'may not',
  'might not', 'cannot guarantee', 'no guarantee', 'not guaranteed', 'at your own risk',
  'best effort', 'disclaimer', 'not affiliated', 'not officially', 'unofficial',
  'submission candidate', 'not submitted', 'not approved', 'not published', 'experimental',
  'use with caution', 'should work', 'hopefully', 'we hope', 'delve', 'seamless',
  'seamlessly', 'leverage', 'tapestry', 'elevate', 'unlock the', 'game-changer',
  'game changer', 'in today\'s', 'ever-evolving', 'embark', 'navigate the',
];

// High-signal secret patterns. Built from parts so this file never matches itself.
const SECRET_PATTERNS = [
  ['AWS access key', new RegExp('AKIA' + '[0-9A-Z]{16}')],
  ['Google API key', new RegExp('AIza' + '[0-9A-Za-z_\\-]{35}')],
  ['OpenAI / Anthropic key', new RegExp('sk-' + '(?:ant-|proj-)?[A-Za-z0-9_\\-]{20,}')],
  ['GitHub token', new RegExp('(?:gh[pousr]_' + '[A-Za-z0-9]{36}|github_pat_' + '[A-Za-z0-9_]{22,})')],
  ['Slack token', new RegExp('xox' + '[baprs]-[A-Za-z0-9-]{10,}')],
  ['Private key block', new RegExp('-----BEGIN ' + '(?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----')],
  ['Stripe live key', new RegExp('(?:sk|rk)_' + 'live_[A-Za-z0-9]{16,}')],
  ['Inline credential', new RegExp('"(?:client_secret|api_key|apiKey|password|access_token|refresh_token)"\\s*:\\s*"[^"]{8,}"', 'i')],
  ['Bearer token', new RegExp('Bearer\\s+' + '[A-Za-z0-9._\\-]{24,}')],
];

const SKIP_DIRS = new Set(['.git', 'node_modules']);
const TEXT_EXTS = new Set(['.md', '.json', '.mjs', '.js', '.sh', '.txt', '.yml', '.yaml', '']);

const errors = [];
let checks = 0;
const fail = (msg) => errors.push(msg);
const check = (cond, msg) => { checks += 1; if (!cond) fail(msg); };

function readJson(rel) {
  const abs = join(ROOT, rel);
  check(existsSync(abs), `${rel} is missing`);
  if (!existsSync(abs)) return null;
  try {
    return JSON.parse(readFileSync(abs, 'utf8'));
  } catch (err) {
    fail(`${rel} is not valid JSON: ${err.message}`);
    return null;
  }
}

function isPng(rel) {
  const abs = join(ROOT, rel);
  if (!existsSync(abs)) return false;
  const sig = readFileSync(abs).subarray(0, 8);
  return sig.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
}

function sameBytes(a, b) {
  const pa = join(ROOT, a);
  const pb = join(ROOT, b);
  return existsSync(pa) && existsSync(pb) && readFileSync(pa).equals(readFileSync(pb));
}

function checkAuthor(rel, author) {
  check(author && author.name === AUTHOR.name && author.url === AUTHOR.url,
    `${rel}: author must be ${JSON.stringify(AUTHOR)}`);
}

function checkSkill(rel, expectedName) {
  const abs = join(ROOT, rel);
  check(existsSync(abs), `${rel} is missing`);
  if (!existsSync(abs)) return;
  const text = readFileSync(abs, 'utf8');
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  check(Boolean(fm), `${rel}: missing YAML frontmatter`);
  if (!fm) return;
  const name = fm[1].match(/^name:\s*(.+)$/m);
  const desc = fm[1].match(/^description:\s*(.+)$/m);
  check(name && name[1].trim() === expectedName, `${rel}: frontmatter name must be "${expectedName}"`);
  check(desc && desc[1].trim().length >= 40, `${rel}: frontmatter description is missing or too short`);
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) walk(abs, out);
    else out.push(abs);
  }
  return out;
}

// LICENSE
{
  const rel = 'LICENSE';
  check(existsSync(join(ROOT, rel)), 'LICENSE is missing');
  if (existsSync(join(ROOT, rel))) {
    const text = readFileSync(join(ROOT, rel), 'utf8');
    check(/UNLICENSED/.test(text), 'LICENSE must declare UNLICENSED');
    check(/all rights reserved/i.test(text), 'LICENSE must state All Rights Reserved');
  }
}

// Claude
{
  const rel = '.claude-plugin/plugin.json';
  const m = readJson(rel);
  if (m) {
    check(m.name === NAME, `${rel}: name must be "${NAME}"`);
    check(m.displayName === DISPLAY_NAME, `${rel}: displayName must be "${DISPLAY_NAME}"`);
    check(m.version === VERSION, `${rel}: version must be ${VERSION}`);
    check(m.license === 'UNLICENSED', `${rel}: license must be UNLICENSED`);
    check(typeof m.description === 'string' && m.description.length > 0, `${rel}: description required`);
    check(m.homepage === HOMEPAGE, `${rel}: homepage must be ${HOMEPAGE}`);
    checkAuthor(rel, m.author);
    if (m.icon) check(isPng(join('.', m.icon)), `${rel}: icon ${m.icon} must be a PNG`);
  }
  const mcp = readJson('.mcp.json');
  check(mcp?.mcpServers?.idocrew?.type === 'http', '.mcp.json: idocrew type must be "http"');
  check(mcp?.mcpServers?.idocrew?.url === MCP_URL, `.mcp.json: idocrew url must be ${MCP_URL}`);
  checkSkill('skills/wedding-review/SKILL.md', 'wedding-review');
}

// ChatGPT / OpenAI Agent Plugin
{
  const base = 'clients/chatgpt';
  const rel = `${base}/plugin.json`;
  const m = readJson(rel);
  if (m) {
    check(m.name === NAME, `${rel}: name must be "${NAME}"`);
    check(m.displayName === DISPLAY_NAME, `${rel}: displayName must be "${DISPLAY_NAME}"`);
    check(m.version === VERSION, `${rel}: version must be ${VERSION}`);
    check(m.license === 'UNLICENSED', `${rel}: license must be UNLICENSED`);
    check(typeof m.description === 'string' && m.description.length > 0, `${rel}: description required`);
    check(m.homepage === HOMEPAGE, `${rel}: homepage must be ${HOMEPAGE}`);
    checkAuthor(rel, m.author);
    check(m.skills === './skills/', `${rel}: skills must be "./skills/"`);
    check(m.mcpServers === './mcp.json', `${rel}: mcpServers must be "./mcp.json"`);
    check(m.assets?.icon === './assets/icon.png', `${rel}: assets.icon must be "./assets/icon.png"`);
  }
  const mcp = readJson(`${base}/mcp.json`);
  check(mcp?.mcpServers?.idocrew?.type === 'http', `${base}/mcp.json: idocrew type must be "http"`);
  check(mcp?.mcpServers?.idocrew?.url === MCP_URL, `${base}/mcp.json: idocrew url must be ${MCP_URL}`);
  check(isPng(`${base}/assets/icon.png`), `${base}/assets/icon.png must be a PNG`);
  check(sameBytes(`${base}/assets/icon.png`, 'assets/icon.png'), `${base}/assets/icon.png must match assets/icon.png`);
  checkSkill(`${base}/skills/idocrew/SKILL.md`, NAME);
  check(existsSync(join(ROOT, base, 'README.md')), `${base}/README.md is missing`);
}

// Gemini CLI
{
  const base = 'extensions/gemini-cli';
  const rel = `${base}/gemini-extension.json`;
  const m = readJson(rel);
  if (m) {
    check(m.name === NAME, `${rel}: name must be "${NAME}"`);
    check(m.version === VERSION, `${rel}: version must be ${VERSION}`);
    check(typeof m.description === 'string' && m.description.length > 0, `${rel}: description required`);
    check(m.contextFileName === 'GEMINI.md', `${rel}: contextFileName must be "GEMINI.md"`);
    check(m.mcpServers?.idocrew?.httpUrl === MCP_URL, `${rel}: idocrew httpUrl must be ${MCP_URL}`);
  }
  check(existsSync(join(ROOT, base, 'GEMINI.md')), `${base}/GEMINI.md is missing`);
}

// Antigravity
{
  const base = 'clients/antigravity';
  const rel = `${base}/plugin.json`;
  const m = readJson(rel);
  if (m) {
    const keys = Object.keys(m);
    const extra = keys.filter((k) => !ANTIGRAVITY_KEYS.includes(k));
    const missing = ANTIGRAVITY_KEYS.filter((k) => !keys.includes(k));
    check(extra.length === 0, `${rel}: unexpected top-level keys: ${extra.join(', ')}`);
    check(missing.length === 0, `${rel}: missing top-level keys: ${missing.join(', ')}`);
    check(m.name === NAME, `${rel}: name must be "${NAME}"`);
    check(m.displayName === DISPLAY_NAME, `${rel}: displayName must be "${DISPLAY_NAME}"`);
    check(m.version === VERSION, `${rel}: version must be ${VERSION}`);
    check(typeof m.description === 'string' && m.description.length > 0, `${rel}: description required`);
    check(m.logo === './assets/icon.png', `${rel}: logo must be "./assets/icon.png"`);
    check(Array.isArray(m.suggestedPrompts) && m.suggestedPrompts.length === 3
      && m.suggestedPrompts.every((p) => typeof p === 'string' && p.trim().length > 0),
    `${rel}: suggestedPrompts must be an array of exactly 3 non-empty strings`);
    checkAuthor(rel, m.author);
    check(m.homepage === HOMEPAGE, `${rel}: homepage must be ${HOMEPAGE}`);
  }
  const mcp = readJson(`${base}/mcp_config.json`);
  check(mcp?.mcpServers?.idocrew?.url === MCP_URL, `${base}/mcp_config.json: idocrew url must be ${MCP_URL}`);
  check(isPng(`${base}/assets/icon.png`), `${base}/assets/icon.png must be a PNG`);
  check(sameBytes(`${base}/assets/icon.png`, 'assets/icon.png'), `${base}/assets/icon.png must match assets/icon.png`);
  checkSkill(`${base}/skills/idocrew/SKILL.md`, NAME);
  check(existsSync(join(ROOT, base, 'README.md')), `${base}/README.md is missing`);
}

// Repository-wide copy and secret scans.
{
  const urlPattern = /https:\/\/idocrew-connectors-[^\s"'`)]*\/api\/mcp[^\s"'`)]*/g;
  for (const abs of walk(ROOT)) {
    const rel = relative(ROOT, abs);
    const ext = extname(abs).toLowerCase();
    if (!TEXT_EXTS.has(ext)) continue;
    const text = readFileSync(abs, 'utf8');

    checks += 1;
    if (text.includes(MIDDLE_DOT)) fail(`${rel}: contains a middle dot (U+00B7)`);

    for (const [label, re] of SECRET_PATTERNS) {
      checks += 1;
      if (re.test(text)) fail(`${rel}: possible hardcoded secret (${label})`);
    }

    for (const found of text.match(urlPattern) ?? []) {
      checks += 1;
      if (found !== MCP_URL) fail(`${rel}: MCP URL ${found} must be ${MCP_URL}`);
    }

    if (ext === '.md' || ext === '.json') {
      const lower = text.toLowerCase().replace(/[\u2018\u2019]/g, '\'');
      for (const phrase of BANNED_PHRASES) {
        checks += 1;
        const re = new RegExp(`(^|[^a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`);
        if (re.test(lower)) fail(`${rel}: banned phrase "${phrase}"`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`Plugin validation FAILED (${errors.length} issue${errors.length === 1 ? '' : 's'}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`Plugin validation passed: ${checks} checks across Claude, ChatGPT, Gemini CLI, and Antigravity.`);
