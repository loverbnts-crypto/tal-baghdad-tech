import { readFileSync, existsSync } from "node:fs";

// --- Read deployment URL + key (from .env.local / env, never printed) ---
function envOrLocal(name) {
  if (process.env[name]) return process.env[name];
  if (existsSync("/project/.env.local")) {
    const txt = readFileSync("/project/.env.local", "utf8");
    const m = txt.match(new RegExp(`^${name}=(.*)$`, "m"));
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  }
  return null;
}

const DEPLOY_URL = envOrLocal("VITE_CONVEX_URL") || envOrLocal("CONVEX_URL");
const DEPLOY_KEY = process.env.CONVEX_DEPLOY_KEY || envOrLocal("CONVEX_DEPLOY_KEY");
if (!DEPLOY_URL || !DEPLOY_KEY) {
  console.error("NO_DEPLOY_CONFIG", JSON.stringify({ DEPLOY_URL: !!DEPLOY_URL, DEPLOY_KEY: !!DEPLOY_KEY }));
  process.exit(1);
}
console.log("DEPLOY_URL:", DEPLOY_URL.replace(/^https?:\/\//, ""));

// --- Call the action via REST API with admin key ---
const url = `${DEPLOY_URL}/api/action/githubSync:readToken`;
const res = await fetch(url, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${DEPLOY_KEY}`,
  },
  body: JSON.stringify({ args: {}, format: "json" }),
});
const text = await res.text();
if (res.status !== 200) {
  console.error("ACTION_FAILED status=", res.status, text.slice(0, 300));
  process.exit(1);
}
let token;
try {
  token = JSON.parse(text).result ?? JSON.parse(text);
} catch {
  token = text;
}
if (typeof token !== "string" || token.length < 20) {
  console.error("NO_TOKEN got:", JSON.stringify(token).slice(0, 120));
  process.exit(1);
}
console.log("TOKEN_OK len=" + token.length);

// --- GitHub checks ---
const REPO = "loverbnts-crypto/tal-baghdad-tech";
const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
const get = async (u) => {
  const r = await fetch(u, { headers });
  return { status: r.status, body: await r.json() };
};

const repo = await get(`https://api.github.com/repos/${REPO}`);
console.log(
  "REPO:",
  JSON.stringify({
    status: repo.status,
    private: repo.body.private,
    defaultBranch: repo.body.default_branch,
    pushedAt: repo.body.pushed_at,
    sizeKb: repo.body.size,
    message: repo.body.message,
  }),
);

const main = await get(`https://api.github.com/repos/${REPO}/branches/main`);
if (main.status === 200) {
  const sha = main.body.commit?.sha;
  console.log("MAIN_SHA:", sha);
  const commit = await get(`https://api.github.com/repos/${REPO}/commits/${sha}`);
  console.log(
    "LATEST_COMMIT:",
    JSON.stringify({
      sha: commit.body.sha,
      message: commit.body.commit?.message?.split("\n")[0],
      tree: commit.body.commit?.tree?.sha,
    }),
  );
} else {
  console.log("MAIN:", JSON.stringify({ status: main.status, message: main.body.message }));
}
