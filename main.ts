// boost-x-daily-20261211-2000 — POSTS.json custodian (Node 22, stdlib only).
//
// The score comes from four X quote posts; this program's whole job is
// to vouch for the manifest that names them and hand it to the output
// directory untouched. Vouching means: the file parses as a JSON
// object with exactly one key, the list holds four addresses, every
// address is a canonical https X status URL from the same account,
// ids climb oldest-first, and none of them predates the pool floor
// post 2130517402744131860 (a quote cannot be older than its pool).
// Anything short of that stops the run with exit code 1 and a reason
// on stderr. The checks lean on the URL parser plus plain string
// surgery rather than pattern matching, and they read no clock, roll
// no dice and touch no network, so two runs always agree.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LIST_SIZE = 4;
const POOL_FLOOR = 2130517402744131860n;
// Snowflake ids carry milliseconds since 2010-11-04T01:42:54.657Z in
// their high bits. The sanity window is intentionally generous: it
// only weeds out ids that cannot be X posts at all (epoch seconds,
// short counters), never anything the calendar could move.
const SNOWFLAKE_EPOCH_MS = 1288834974657n;
const EARLIEST_YEAR = 2018;
const LATEST_YEAR = 2037;

const X_HOSTS = ["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"];
// First path segments X keeps for itself; none of them is a handle.
const RESERVED_SEGMENTS = [
  "home", "explore", "notifications", "messages", "search", "settings",
  "i", "web", "compose", "login", "signup", "tos", "privacy", "share",
  "intent", "hashtag",
];

function reject(reason) {
  process.stderr.write(`manifest refused: ${reason}\n`);
  process.exit(1);
}

function isDigit(ch) {
  return ch >= "0" && ch <= "9";
}

function isHandleChar(ch) {
  return (
    (ch >= "a" && ch <= "z") ||
    (ch >= "A" && ch <= "Z") ||
    isDigit(ch) ||
    ch === "_"
  );
}

// A handle is 1..15 handle characters with at least one letter or
// digit in it, and it is never one of X's own route words.
function checkHandle(segment, slot) {
  const where = `posts[${slot}]`;
  if (segment.length < 1 || segment.length > 15) {
    reject(`${where}: handle "${segment}" is ${segment.length} characters, X allows 1..15`);
  }
  let lettersOrDigits = 0;
  for (const ch of segment) {
    if (!isHandleChar(ch)) {
      reject(`${where}: handle "${segment}" contains "${ch}", which X never allows`);
    }
    if (ch !== "_") lettersOrDigits += 1;
  }
  if (lettersOrDigits === 0) {
    reject(`${where}: handle "${segment}" is underscores only`);
  }
  const lowered = segment.toLowerCase();
  if (RESERVED_SEGMENTS.includes(lowered)) {
    reject(`${where}: "${segment}" is an X route word, not an account`);
  }
  return lowered;
}

// A post id is decimal digits with no leading zero, and its embedded
// timestamp must land in a plausible year for an X post.
function checkPostId(segment, slot) {
  const where = `posts[${slot}]`;
  if (segment.length === 0) reject(`${where}: the id segment is empty`);
  for (const ch of segment) {
    if (!isDigit(ch)) reject(`${where}: id "${segment}" is not plain decimal digits`);
  }
  if (segment.length > 1 && segment[0] === "0") {
    reject(`${where}: id "${segment}" starts with a zero`);
  }
  const id = BigInt(segment);
  const year = new Date(Number((id >> 22n) + SNOWFLAKE_EPOCH_MS)).getUTCFullYear();
  if (year < EARLIEST_YEAR || year > LATEST_YEAR) {
    reject(`${where}: id ${segment} decodes to ${year}, outside ${EARLIEST_YEAR}..${LATEST_YEAR}`);
  }
  return id;
}

// Parse one address with the URL parser, then hold every piece to the
// canonical shape: https, an X host, no port, no credentials, no
// query, no fragment, and a path of exactly <handle>/status/<id>.
function dissectAddress(value, slot) {
  const where = `posts[${slot}]`;
  if (typeof value !== "string") reject(`${where}: entry is not a string`);
  if (value.length === 0 || value !== value.trim()) {
    reject(`${where}: address is empty or padded with whitespace`);
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    reject(`${where}: "${value}" does not parse as a URL`);
  }
  if (url.protocol !== "https:") {
    reject(`${where}: scheme "${url.protocol}" — only https is canonical here`);
  }
  if (!X_HOSTS.includes(url.hostname)) {
    reject(`${where}: host "${url.hostname}" is not an X host`);
  }
  if (url.port !== "" || url.username !== "" || url.password !== "") {
    reject(`${where}: address carries a port or credentials`);
  }
  if (url.search !== "" || url.hash !== "") {
    reject(`${where}: address carries a query or fragment`);
  }
  const segments = url.pathname.split("/").filter((part) => part.length > 0);
  if (segments.length !== 3) {
    reject(`${where}: path "${url.pathname}" is not <handle>/status/<id>`);
  }
  if (segments[1] !== "status") {
    reject(`${where}: middle segment "${segments[1]}", expected "status"`);
  }
  // Rebuild the address from its vetted pieces and demand it matches
  // the input byte for byte, so doubled slashes or stray encodings
  // cannot slip a second spelling of the same post past the gate.
  const rebuilt = `https://${url.hostname}/${segments[0]}/status/${segments[2]}`;
  if (rebuilt !== value) {
    reject(`${where}: "${value}" is not the canonical spelling of its own address`);
  }
  return { handle: checkHandle(segments[0], slot), id: checkPostId(segments[2], slot) };
}

function readManifest(file) {
  let raw;
  try {
    raw = readFileSync(file);
  } catch (err) {
    reject(`cannot read ${file} (${err.code ?? err.message})`);
  }
  let doc;
  try {
    doc = JSON.parse(raw.toString("utf8"));
  } catch {
    reject("POSTS.json is not valid JSON");
  }
  if (doc === null || typeof doc !== "object" || Array.isArray(doc)) {
    reject("POSTS.json must be a JSON object");
  }
  const keys = Object.keys(doc);
  if (keys.length !== 1 || keys[0] !== "posts") {
    reject(`POSTS.json must hold exactly the key "posts", found: ${keys.join(", ") || "(none)"}`);
  }
  if (!Array.isArray(doc.posts)) reject('"posts" must be an array');
  if (doc.posts.length !== LIST_SIZE) {
    reject(`the entry names ${LIST_SIZE} posts, the manifest lists ${doc.posts.length}`);
  }
  return { raw, posts: doc.posts };
}

// Whole-list audit: one account across all four rows, ids strictly
// climbing (oldest first, no repeats), and every id younger than the
// pool floor — snowflakes grow with time, so the floor test is a
// single integer comparison and never depends on when this runs.
function auditList(posts) {
  const rows = posts.map((value, slot) => dissectAddress(value, slot));
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].id <= POOL_FLOOR) {
      reject(`posts[${i}]: id ${rows[i].id} does not postdate the pool floor ${POOL_FLOOR}`);
    }
    if (i > 0 && rows[i].id <= rows[i - 1].id) {
      reject(`posts[${i}]: ids must climb oldest-first with no repeats (${rows[i - 1].id} then ${rows[i].id})`);
    }
  }
  const account = rows[0].handle;
  for (let i = 1; i < rows.length; i += 1) {
    if (rows[i].handle !== account) {
      reject(`posts[${i}]: account @${rows[i].handle} differs from @${account} — one account per entry`);
    }
  }
  return account;
}

// A short FNV-1a digest of the manifest bytes, printed on acceptance
// so two runs over the same file can be eyeballed as identical. It is
// a fingerprint for humans, not a gate: nothing branches on it.
function manifestDigest(bytes) {
  let hash = 0x811c9dc5;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const { raw, posts } = readManifest(join(botDir, "POSTS.json"));
const account = auditList(posts);
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), raw);
console.log(
  `manifest accepted: ${posts.length} posts by @${account} ` +
  `(digest ${manifestDigest(raw)}), copied to ${join(outDir, "POSTS.json")}`,
);
