import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const token = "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";
const repo = "loverbnts-crypto/tal-baghdad-tech";
const root = "/project";
const headers = {
  Authorization: "Bearer " + token,
  Accept: "application/vnd.github+json",
  "Content-Type": "application/json",
};

async function gh(path, method = "GET", body) {
  const r = await fetch("https://api.github.com" + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 404) {
    throw new Error(method + " " + path + " -> " + r.status + " " + (json.message || ""));
  }
  return { status: r.status, json };
}

// --- 1) Collect project files (same set as the local git commit) ---
const EXCLUDE = new Set(["node_modules", ".git", "dist", ".env.local", ".env"]);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (EXCLUDE.has(name) || name.startsWith(".") && name === ".env") continue;
    const full = join(dir, name);
    const rel = full.slice(root.length + 1).replaceAll("\\", "/");
    if (name === ".env.local" || name.endsWith(".mjs")) continue;
    if (statSync(full).isDirectory()) walk(full);
    else files.push(rel);
  }
})(root);
console.log("FILES:", files.length);

// --- 2) Upload blobs ---
const tree = [];
for (let i = 0; i < files.length; i++) {
  const rel = files[i];
  const content = readFileSync(join(root, rel));
  const { status, json } = await gh("/repos/" + repo + "/git/blobs", "POST", {
    content: content.toString("base64"),
    encoding: "base64",
  });
  if (status !== 201) throw new Error("blob failed " + rel + " " + status + " " + (json.message || ""));
  tree.push({ path: rel, mode: "100644", type: "blob", sha: json.sha });
  if ((i + 1) % 40 === 0) console.log("blobs:", i + 1);
}
console.log("BLOBS_DONE:", tree.length);

// --- 3) Create tree ---
const t = await gh("/repos/" + repo + "/git/trees", "POST", { tree });
if (t.status !== 201) throw new Error("tree failed " + t.status);
console.log("TREE:", t.json.sha);

// --- 4) Check existing ref ---
const ref = await gh("/repos/" + repo + "/git/ref/heads/main");
console.log("EXISTING_REF:", ref.status === 200 ? ref.json.object.sha : "none");

// --- 5) Commit ---
const parents = ref.status === 200 ? [ref.json.object.sha] : [];
const author = { name: "loverbnts-crypto", email: "loverbnts-crypto@users.noreply.github.com" };
const c = await gh("/repos/" + repo + "/git/commits", "POST", {
  message: "Initial commit: Tal Baghdad premium Arabic electronics e-commerce + admin dashboard",
  tree: t.json.sha,
  parents,
  author,
  committer: author,
});
if (c.status !== 201) throw new Error("commit failed " + c.status + " " + (c.json.message || ""));
console.log("COMMIT:", c.json.sha);

// --- 6) Update ref ---
let up;
if (ref.status === 200) {
  up = await gh("/repos/" + repo + "/git/refs/heads/main", "PATCH", { sha: c.json.sha, force: true });
} else {
  up = await gh("/repos/" + repo + "/git/refs", "POST", { ref: "refs/heads/main", sha: c.json.sha });
}
if (up.status !== 200 && up.status !== 201) throw new Error("ref failed " + up.status + " " + (up.json.message || ""));
console.log("REF_UPDATED");

// --- 7) Verify ---
const head = await gh("/repos/" + repo + "/commits/main");
console.log("REMOTE_HEAD:", head.json.sha, "| files in tree:", head.json.commit?.tree?.sha || "n/a");
const contents = await gh("/repos/" + repo + "/contents");
if (contents.status === 200) {
  console.log("TOP_LEVEL:", contents.json.map((f) => f.name).join(", "));
}
console.log("DONE");
