import { ConvexError, v } from "convex/values";
import { Scrypt } from "lucia";
import { isStaffRole } from "./roles";
import {
  internalMutation,
  mutation,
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
 * - The one-time token is minted OUT-OF-BAND only: an HTTP action gated by
 *   the `ADMIN_BOOTSTRAP_SECRET` server env var generates it (Node crypto)
 *   and relays it to the site owner, who passes it to the account holder.
 *   The minting is an INTERNAL mutation — it cannot be called from the
 *   public frontend, so no visitor can mint a token for an admin email.
 * - Redemption (`setAdminFirstPassword`) only works for STAFF accounts
 *   (super_admin / admin / employee) that do NOT already have a password
 *   credential. A regular customer can never use it to gain admin access,
 *   and it can never overwrite an existing password (that is the job of the
 *   signed-in change-password action, which verifies the current password
 *   first).
 * - The new password is stored ONLY as a Scrypt hash — the exact same
 *   algorithm/parameters the `password` provider uses (lucia's Scrypt). The
 *   hash is round-trip verified BEFORE the token is consumed, so a bad hash
 *   fails the migration without touching the account.
 * - The token is single-use (deleted on success) and expires after 30 min.
 */

const RESET_SETTING_KEY = "admin_first_password_reset";
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

async function findPendingReset(ctx: MutationCtx) {
  return await ctx.db
    .query("appSettings")
    .withIndex("by_key", (q) => q.eq("key", RESET_SETTING_KEY))
    .first();
}

/**
 * INTERNAL: store a pending first-password reset for a staff account.
 * Never callable from the client — only from the gated HTTP action
 * (`adminBootstrapHttp.mintAdminResetToken`), which is the one place that
 * generates the token (Node `crypto`) and relays it to the site owner.
 * Creating a new token invalidates any previous pending one.
 */
export const createAdminResetTokenInternal = internalMutation({
  args: { email: v.string(), token: v.string() },
  handler: async (ctx, { email, token }) => {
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

    const expiresAt = Date.now() + RESET_TTL_MS;
    const previous = await findPendingReset(ctx);
    if (previous) await ctx.db.delete(previous._id);

    await ctx.db.insert("appSettings", {
      key: RESET_SETTING_KEY,
      value: { email: accountEmail, token, expiresAt },
    });

    return { ok: true, email: accountEmail, expiresAt };
  },
});

/**
 * Establish the FIRST password for a legacy staff account.
 *
 * Requires: a pending one-time token (minted via the gated HTTP action),
 * the account's exact email, and the new password. Refuses customers,
 * refuses accounts that already have a password, and consumes the token so
 * it can only be used once.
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
    // providerAccountId = email, secret = Scrypt hash. Then round-trip the
    // hash with the provider's own algorithm BEFORE consuming the token so a
    // bad hash can never lock the account into an unusable state.
    const scrypt = new Scrypt();
    const secret = await scrypt.hash(newPassword);
    const verified = await scrypt.verify(secret, newPassword);
    if (!verified) {
      throw new ConvexError("تعذر إنشاء كلمة المرور — حاول مرة أخرى");
    }
    await ctx.db.insert("authAccounts", {
      userId: user._id,
      provider: "password",
      providerAccountId: accountEmail,
      secret,
    });

    // One-time use: consume the token.
    await ctx.db.delete(pending._id);

    return { ok: true, email: accountEmail };
  },
});
