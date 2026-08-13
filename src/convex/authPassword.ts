import {
  getAuthSessionId,
  getAuthUserId,
  invalidateSessions,
  modifyAccountCredentials,
  retrieveAccount,
} from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { api } from "./_generated/api";
import { action } from "./_generated/server";

/**
 * Secure password change for the signed-in customer.
 *
 * Security properties:
 * - The CURRENT password is verified server-side against the stored Scrypt
 *   hash before anything is allowed — the client is never trusted.
 * - The NEW password is stored ONLY as a Scrypt hash by the `password`
 *   provider's crypto. Plaintext never touches the database or the UI.
 * - Every other session is invalidated after the change (the current
 *   session is kept so the user isn't logged out on this device).
 * - Anonymous (guest) accounts have no password credential and are rejected.
 */
export const changePassword = action({
  args: {
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, { currentPassword, newPassword }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) {
      throw new ConvexError("يجب تسجيل الدخول أولاً");
    }

    const me = await ctx.runQuery(api.users.currentUser);
    const email = me?.email;
    if (!email) {
      throw new ConvexError("لا يمكن تغيير كلمة المرور لهذا الحساب");
    }
    if (newPassword.length < 8) {
      throw new ConvexError("كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل");
    }
    if (newPassword === currentPassword) {
      throw new ConvexError("كلمة المرور الجديدة مطابقة للكلمة الحالية");
    }

    // Verify the current password (throws on mismatch / rate-limited).
    try {
      await retrieveAccount(ctx, {
        provider: "password",
        account: { id: email, secret: currentPassword },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : String(error);
      if (message === "TooManyFailedAttempts") {
        throw new ConvexError(
          "محاولات كثيرة خاطئة — حاول مرة أخرى بعد قليل",
        );
      }
      throw new ConvexError("كلمة المرور الحالية غير صحيحة");
    }

    // Store the new password (Scrypt-hashed by the password provider).
    await modifyAccountCredentials(ctx, {
      provider: "password",
      account: { id: email, secret: newPassword },
    });

    // Sign out every session except this device's.
    const sessionId = await getAuthSessionId(ctx);
    await invalidateSessions(ctx, {
      userId,
      except: sessionId === null ? [] : [sessionId],
    });

    return { ok: true };
  },
});
