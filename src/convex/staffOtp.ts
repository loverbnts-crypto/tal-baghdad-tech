/**
 * Admin-dashboard-only OTP flow (staff authentication).
 *
 * This module is completely separate from the public customer
 * authentication (email + password via the `password` provider). It backs
 * the dedicated `staff-otp` ConvexCredentials provider:
 *
 *  1. `requestStaffOtp` (action, adminOtp.ts) — checks the email belongs to
 *     a staff account, generates a 6-digit code, stores ONLY its SHA-256
 *     hash, and emails the code to that address.
 *  2. The `staff-otp` provider's `authorize` callback (exported below)
 *     verifies the code atomically inside `verifyStaffOtpInternal` and, on
 *     success, returns the EXISTING staff user's ID — the auth library then
 *     creates a session for that exact same user (same ID, same role, same
 *     data; nothing is created, linked or downgraded).
 *
 * Security:
 *  - Every step re-checks the account is staff (super_admin / admin /
 *    employee). A regular customer can never request or redeem a code.
 *  - A SUSPENDED staff account (suspendedAt set) can never request a code
 *    (adminOtp.ts) nor redeem one (see verifyStaffOtpInternal below) — even
 *    if a previously issued code leaked.
 *  - Codes are stored hashed (SHA-256 — the same primitive the auth library
 *    itself uses), expire after 10 minutes, allow 5 attempts, and are
 *    single-use (deleted on success).
 *  - Resends are throttled to one per minute per email.
 */

import { sha256 } from "@oslojs/crypto/sha2";
import { encodeHexLowerCase } from "@oslojs/encoding";
import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, internalQuery } from "./_generated/server";
import { isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";

export const STAFF_OTP_TTL_MS = 10 * 60 * 1000; // code validity window
export const STAFF_OTP_MAX_ATTEMPTS = 5; // failed attempts before invalidation
export const STAFF_OTP_RESEND_COOLDOWN_MS = 60 * 1000; // min between resends

/** SHA-256 hex digest — same primitive the auth library uses internally. */
export async function sha256Hex(value: string): Promise<string> {
  return encodeHexLowerCase(sha256(new TextEncoder().encode(value)));
}

/**
 * INTERNAL — find a user by their (normalized) email. Only callable from
 * actions, so the storefront can never probe staff emails directly.
 */
export const getStaffUserByEmail = internalQuery({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const user = await ctx.db
      .query("users")
      .withIndex("email", (q) => q.eq("email", email))
      .unique();
    return user ?? null;
  },
});

/**
 * INTERNAL — persist a new staff OTP code (replaces any previous one for
 * that email). Enforces the one-minute resend cooldown.
 */
export const storeCodeInternal = internalMutation({
  args: {
    email: v.string(), // normalized (lowercase, trimmed)
    userId: v.id("users"),
    codeHash: v.string(),
    expiresAt: v.number(),
  },
  handler: async (ctx, { email, userId, codeHash, expiresAt }) => {
    const existing = await ctx.db
      .query("staffOtpCodes")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (
      existing &&
      existing.expiresAt > Date.now() &&
      Date.now() - existing.createdAt < STAFF_OTP_RESEND_COOLDOWN_MS
    ) {
      throw new ConvexError(
        "تم إرسال رمز مؤخراً — انتظر دقيقة قبل طلب رمز جديد",
      );
    }
    if (existing) await ctx.db.delete(existing._id);
    await ctx.db.insert("staffOtpCodes", {
      email,
      userId,
      codeHash,
      expiresAt,
      attempts: 0,
      createdAt: Date.now(),
    });
  },
});

/**
 * INTERNAL — atomically verify a code for a staff account. Throws a specific
 * Arabic ConvexError on every failure so the /admin login page can surface
 * the exact reason. On success the code is consumed (single use).
 */
export const verifyStaffOtpInternal = internalMutation({
  args: {
    email: v.string(),
    codeHash: v.string(),
  },
  handler: async (ctx, { email, codeHash }) => {
    const record = await ctx.db
      .query("staffOtpCodes")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (!record) {
      throw new ConvexError(
        "لم يتم طلب رمز لهذا البريد — اطلب رمزاً جديداً أولاً",
      );
    }
    if (Date.now() > record.expiresAt) {
      await ctx.db.delete(record._id);
      throw new ConvexError("انتهت صلاحية الرمز — اطلب رمزاً جديداً");
    }
    if (record.attempts >= STAFF_OTP_MAX_ATTEMPTS) {
      await ctx.db.delete(record._id);
      throw new ConvexError(
        "محاولات خاطئة كثيرة — اطلب رمزاً جديداً من صفحة الدخول",
      );
    }
    if (record.codeHash !== codeHash) {
      await ctx.db.patch(record._id, { attempts: record.attempts + 1 });
      throw new ConvexError("الرمز غير صحيح — تحقق منه وحاول مرة أخرى");
    }

    // Staff-only, re-checked at redemption time (defense in depth): a
    // customer account can never redeem a code even if one leaked.
    const user = await ctx.db.get(record.userId);
    if (!user || !isStaffRole(user.role)) {
      await ctx.db.delete(record._id);
      throw new ConvexError("هذا البريد غير مصرح له بدخول لوحة التحكم");
    }

    // Suspended staff can never redeem a code — even one that leaked. The
    // code is consumed so a suspended account cannot keep retrying it.
    if (isStaffSuspended(user)) {
      await ctx.db.delete(record._id);
      throw new ConvexError("حسابك موقوف مؤقتاً — تواصل مع الإدارة");
    }

    // Single-use: consume the code.
    await ctx.db.delete(record._id);
    return { userId: user._id };
  },
});

/**
 * `authorize` callback for the `staff-otp` ConvexCredentials provider.
 * Runs inside the auth `signIn` action (Node runtime). Returns the existing
 * staff user's ID on success so the library signs that exact user in, or
 * surfaces the specific Arabic failure from the verification mutation.
 */
export async function staffOtpAuthorize(
  credentials: any,
  ctx: any,
): Promise<{ userId: Id<"users"> }> {
  const email = String(credentials?.email ?? "").trim().toLowerCase();
  const code = String(credentials?.code ?? "").trim();
  if (!email || !/^\d{6}$/.test(code)) {
    throw new ConvexError("أدخل بريدك الإلكتروني والرمز المكوّن من 6 أرقام");
  }
  const codeHash = await sha256Hex(code);
  const result = await ctx.runMutation("staffOtp:verifyStaffOtpInternal", {
    email,
    codeHash,
  });
  return { userId: result.userId as Id<"users"> };
}
