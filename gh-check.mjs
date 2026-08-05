import { execSync } from "node:child_process";

const OUT = execSync(`cd /project && npx convex run githubSync:readToken '{}' 2>&1`, {
  encoding: "utf8",
  timeout: 120000,
});
const m = OUT.match(/["']([A-Za-z0-9_\-]{20,})["']/);
const token = m ? m[1] : null;
if (!token) {
  console.error("NO_TOKEN", OUT.slice(0, 200));
  process.exit(1);
}
console.log("TOKEN_OK len=" + token.length);

const REPO = "loverbnts-crypto/tal-baghdad-tech";
const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };

const get = async (url) => {
  const res = await fetch(url, { headers });
  const body = await res.json();
  return { status: res.status, body };
};

// 1. Repo metadata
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

// 2. Latest commit on main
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
      files: commit.body.files?.length ?? "n/a",
      tree: commit.body.commit?.tree?.sha,
    }),
  );
} else {
  console.log("MAIN:", JSON.stringify({ status: main.status, message: main.body.message }));
}
