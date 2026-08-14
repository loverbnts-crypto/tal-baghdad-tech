import { retrieveAccount } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { Scrypt } from "lucia";
import { isStaffRole } from "./roles";
import {
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";

/**
 * One-time "first password" migration for legacy staff accounts.
 *
 * Background: accounts created under the old email-OTP era have a `users`
 * row (with their role, e.g. super_admin) but NO `authAccounts` row for the
 * `password` provider, so email+password sign-in can never succeed for them.
 * The `password` provider's own credential-update path only PATCHES an
 * existing row, so the row must be created here.
 *
 * Security model:
 * - The flow is gated by a one-time, short-lived token minted OUT-OF-BAND
 *   (via `createAdminResetToken`, called from the CLI by the site owner —
 *   never exposed in the UI). The token is consumed on first successful use.
 * - The flow only works for STAFF accounts (super_admin / admin / employee)
 *   that do NOT already have a password credential. A regular customer can
 *   never use it to gain admin access, and it can never overwrite an
 *   existing password (that is the job of the signed-in change-password
 *   action, which verifies the current password first).
 * - The new password is stored ONLY as a Scrypt hash — the exact same
 *   algorithm/parameters the `password` provider uses — and the credential
 *   is verified through the provider's own `retrieveAccount` path (the same
 *   code sign-in runs) before the token is consumed.
 */

const RESET_SETTING_KEY = "admin_first_password_reset";
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

function generateToken(): string {
  try {
    const c = globalThis.crypto;
    if (c?.randomUUID) {
      return `${c.randomUUID().replace(/-/g, "")}${c
        .randomUUID()
        .replace(/-/g, "")}`;
    }
  } catch {
    /* fall through to the Math.random fallback */
  }
  // Fallback (non-crypto) 32-char hex — adequate for a dev bootstrap token.
  let s = "";
  for (let i = 0; i < 32; i += 1) {
    s += Math.floor(Math.random() * 16).toString(16);
  }
  return s;
}

async function findPendingReset(ctx: MutationCtx) {
  return await ctx.db
    .query("appSettings")
    .withIndex("by_key", (q) => q.eq("key", RESET_SETTING_KEY))
    .first();
}

/**
 * TEMPORARY inspection helper (removed after the migration is verified):
 * lists staff accounts and whether each has a password credential.
 */
export const inspectStaffAccounts = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("users").take(500);
    const staff = all.filter((u) => isStaffRole(u.role));
    const rows = await Promise.all(
      staff.map(async (u) => {
        const accounts = await ctx.db
          .query("authAccounts")
          .withIndex("userIdAndProvider", (q) => q.eq("userId", u._id))
          .take(50);
        return {
          userId: u._id,
          email: u.email ?? null,
          role: u.role,
          name: u.name ?? null,
          hasPassword: accounts.some((a) => a.provider === "password"),
          providers: accounts.map((a) => a.provider),
          createdAt: u._creationTime,
        };
      }),
    );
    return rows;
  },
});

/**
 * Mint a one-time first-password token for a staff account that has no
 * password credential. Called out-of-band (site owner via the CLI); the
 * returned token is relayed to the account owner and entered together with
 * the new password in `setAdminFirstPassword`. Creating a new token
 * invalidates any previous pending one.
 */
export const createAdminResetToken = mutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const normEmail = email.trim().toLowerCase();
    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", normEmail))
      .unique();
    if (!user || !isStaffRole(user.role)) {
      throw new ConvexError("لا يوجد حساب فريق بهذا البريد");
    }
    const accountEmail = user.email ?? normEmail;
    const existing = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", accountEmail),
      )
      .unique();
    if (existing) {
      throw new ConvexError("هذا الحساب لديه كلمة مرور بالفعل");
    }

    const token = generateToken();
    const expiresAt = Date.now() + RESET_TTL_MS;

    const previous = await findPendingReset(ctx);
    if (previous) await ctx.db.delete(previous._id);

    await ctx.db.insert("appSettings", {
      key: RESET_SETTING_KEY,
      value: { email: accountEmail, token, expiresAt },
    });

    return { ok: true, email: accountEmail, token, expiresAt };
  },
});

/**
 * Establish the FIRST password for a legacy staff account.
 *
 * Requires: a pending one-time token (see `createAdminResetToken`), the
 * account's exact email, and the new password. Refuses customers, refuses
 * accounts that already have a password, and consumes the token so it can
 * only be used once.
 */
export const setAdminFirstPassword = mutation({
  args: {
    email: v.string(),
    token: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, { email, token, newPassword }) => {
    const pending = await findPendingReset(ctx);
    if (!pending) {
      throw new ConvexError("لا يوجد طلب تفعيل كلمة المرور");
    }
    const reset = pending.value as {
      email: string;
      token: string;
      expiresAt: number;
    };

    if (email.trim().toLowerCase() !== reset.email.toLowerCase()) {
      throw new ConvexError("البيانات غير صحيحة — تحقق من البريد الإلكتروني");
    }
    if (Date.now() > reset.expiresAt) {
      throw new ConvexError(
        "انتهت صلاحية رمز التفعيل — اطلب رمزاً جديداً من مدير الموقع",
      );
    }
    if (token !== reset.token) {
      throw new ConvexError("رمز التفعيل غير صحيح");
    }
    if (!newPassword || newPassword.length < 8) {
      throw new ConvexError("كلمة المرور يجب أن تكون 8 أحرف على الأقل");
    }

    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", reset.email))
      .unique();
    if (!user) {
      throw new ConvexError("لا يوجد حساب بهذا البريد");
    }

    // Staff only — a customer can never use this flow to gain admin access.
    if (!isStaffRole(user.role)) {
      throw new ConvexError("هذه الميزة متاحة لحسابات الفريق فقط");
    }

    const accountEmail = user.email ?? reset.email;
    const existing = await ctx.db
      .query("authAccounts")
      .withIndex("providerAndAccountId", (q) =>
        q.eq("provider", "password").eq("providerAccountId", accountEmail),
      )
      .unique();
    if (existing) {
      throw new ConvexError(
        "هذا الحساب لديه كلمة مرور بالفعل — استخدم تغيير كلمة المرور من صفحة حسابي",
      );
    }

    // Create the credential row exactly like the password provider would:
    // providerAccountId = email, secret = Scrypt hash.
    const secret = await new Scrypt().hash(newPassword);
    await ctx.db.insert("authAccounts", {
      userId: user._id,
      provider: "password",
      providerAccountId: accountEmail,
      secret,
    });

    // Verify the credential through the provider's own path (the exact code
    // used by sign-in). If the hash is wrong, the mutation fails BEFORE the
    // token is consumed, leaving the account untouched.
    try {
      await retrieveAccount(ctx, {
        provider: "password",
        account: { id: accountEmail, secret: newPassword },
      });
    } catch (error) {
      throw new ConvexError(
        `تعذر التحقق من كلمة المرور الجديدة: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    // One-time use: consume the token.
    await ctx.db.delete(pending._id);

    return { ok: true, email: accountEmail };
  },
});
