import { execSync } from "node:child_process";

const project = "/project";

// 1) Pull the GITHUB_TOKEN from the Convex action (stored in API Keys).
let out;
try {
  out = execSync("npx convex run githubSync:readToken", {
    encoding: "utf8",
    cwd: project,
  });
} catch (e) {
  console.log("CONVEX_RUN_ERROR:", String(e.message).split("\n")[0]);
  process.exit(1);
}
const token = out.trim().replace(/^['"]+|['"]+$/g, "").trim();
console.log("TOKEN_LEN:", token.length, "PREFIX:", token.slice(0, 4));
if (!token || token.length < 20) {
  console.log("TOKEN_MISSING_OR_TOO_SHORT");
  process.exit(1);
}

// 2) Verify the token against the GitHub API + inspect the repo.
const auth = { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" };
async function gh(path) {
  const r = await fetch("https://api.github.com" + path, { headers: auth });
  const json = await r.json().catch(() => ({}));
  return { status: r.status, json };
}

const user = await gh("/user");
console.log("AUTH:", user.status === 200 ? `OK as ${user.json.login}` : `FAILED (HTTP ${user.status})`);

const repo = await gh("/repos/loverbnts-crypto/tal-baghdad-tech");
if (repo.status === 200) {
  console.log(
    "REPO:", repo.json.full_name,
    "| default_branch:", repo.json.default_branch,
    "| pushed_at:", repo.json.pushed_at,
    "| size_kb:", repo.json.size,
  );
  const contents = await gh("/repos/loverbnts-crypto/tal-baghdad-tech/contents");
  if (contents.status === 200) {
    console.log("TOP_LEVEL_FILES:", (contents.json || []).map((f) => f.name).join(", ") || "(empty)");
  } else {
    console.log("TOP_LEVEL_STATUS:", contents.status, contents.json.message || "");
  }
} else {
  console.log("REPO_STATUS:", repo.status, repo.json.message || "");
  process.exit(1);
}

// 3) Push the local commit.
const pushEnv = { ...process.env, GITHUB_TOKEN: token };
try {
  const res = execSync("git push -u origin main", { encoding: "utf8", cwd: project, env: pushEnv });
  console.log("PUSH_OK:", res.trim());
} catch (e) {
  const err = ((e.stdout || "") + " " + (e.stderr || "")).trim();
  console.log("PUSH_FAILED:", err.split("\n").slice(0, 6).join(" | "));
  process.exit(2);
}

// 4) Verify the commit landed.
const head = await gh("/repos/loverbnts-crypto/tal-baghdad-tech/commits/main");
if (head.status === 200) {
  console.log("REMOTE_HEAD:", head.json.sha, "| msg:", head.json.commit?.message?.split("\n")[0] || "");
} else {
  console.log("VERIFY_STATUS:", head.status, head.json.message || "");
}
