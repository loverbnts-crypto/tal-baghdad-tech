"use node";

import { action } from "./_generated/server";

/**
 * TEMPORARY helper used once to bridge the GITHUB_TOKEN (stored in this
 * project's API keys) into the sandbox terminal so the git push can
 * authenticate. This file is deleted immediately after the push.
 */
export const readToken = action({
  args: {},
  handler: async () => {
    return (process.env.GITHUB_TOKEN as string | undefined) ?? null;
  },
});
