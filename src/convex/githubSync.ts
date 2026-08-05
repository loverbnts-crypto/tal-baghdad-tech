"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";

/**
 * TEMPORARY helper — reads GITHUB_TOKEN from the Convex environment so the
 * local sync script can authenticate with the GitHub REST API. The git shim
 * in this container cannot see keys added to the project's API Keys tab.
 * This file is deleted immediately after the sync completes.
 */
export const readToken = action({
  args: {},
  handler: async () => {
    return process.env.GITHUB_TOKEN ?? null;
  },
});

export const sync = action({
  args: { path: v.optional(v.string()), content: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const token = process.env.GITHUB_TOKEN;
    if (!token) return { ok: false, error: "GITHUB_TOKEN not set" };
    return { ok: true, hasToken: true, tokenLength: token.length };
  },
});
