"use node";

/**
 * Admin-dashboard-only OTP request (staff authentication).
 *
 * `requestStaffOtp` is the ONLY public entry point of the staff OTP flow
 * besides the `staff-otp` provider itself (see staffOtp.ts). It is exposed
 * on the /admin login page only — never on /auth or any customer flow.
 *
 * The code is emailed through Resend (independent transactional email
 * provider) using RESEND_API_KEY read from the Convex server environment.
 * No Freebuff authentication, no Freebuff/VLY email gateway and no
 * third-party branding is involved — the email is pure Tel Baghdad.
 *
 * Server-side only: the API key lives in the Convex environment variables
 * and is never exposed to the client.
 */

import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { Resend } from "resend";
import { isStaffRole } from "./roles";
import { isStaffSuspended } from "./staffAccess";
import { sha256Hex, STAFF_OTP_TTL_MS } from "./staffOtp";

/** Cryptographically random 6-digit code (WebCrypto — no Math.random). */
function generateSixDigitCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const value =
    ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
  return String(value % 1_000_000).padStart(6, "0");
}

/** Branded Arabic email body — Tel Baghdad only, no external branding. */
function otpEmailHtml(code: string, expiresInMinutes: number): string {
  return `
    <div dir="rtl" style="font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background: #f6f6f6; padding: 24px; text-align: center;">
      <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e8e6df;">
        <div style="font-size: 20px; font-weight: 800; color: #1a1a1a;">تل بغداد <span style="color: #b8860b;">للتقنيات الحديثة</span></div>
        <div style="height: 2px; width: 64px; background: linear-gradient(90deg, #d4af37, #8a6d1a); margin: 12px auto 20px;"></div>
        <h1 style="font-size: 18px; color: #1a1a1a; margin: 0 0 8px;">رمز الدخول إلى لوحة التحكم</h1>
        <p style="font-size: 14px; color: #666; margin: 0 0 20px;">استخدم الرمز التالي لإتمام تسجيل الدخول — صالح لمدة ${expiresInMinutes} دقائق فقط</p>
        <div style="display: inline-block; letter-spacing: 10px; font-size: 34px; font-weight: 800; color: #b8860b; background: #faf7ee; border: 1px dashed #d4af37; border-radius: 12px; padding: 14px 24px;" dir="ltr">${code}</div>
        <p style="font-size: 12px; color: #999; margin-top: 22px;">إذا لم تطلب هذا الرمز، تجاهل هذه الرسالة.</p>
      </div>
    </div>`;
}

export const requestStaffOtp = action({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    const normEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
      throw new ConvexError("يرجى إدخال بريد إلكتروني صحيح");
    }

    // Staff-only: customers can never request an admin code.
    const user = await ctx.runQuery(internal.staffOtp.getStaffUserByEmail, {
      email: normEmail,
    });
    if (!user || !isStaffRole(user.role)) {
      throw new ConvexError(
        "هذا البريد غير مسجّل كأحد أعضاء فريق العمل — الدخول مخصص للمشرفين فقط",
      );
    }

    // Suspended staff cannot request a code at all — no OTP is ever issued
    // to a suspended account.
    if (isStaffSuspended(user)) {
      throw new ConvexError("حسابك موقوف مؤقتاً — تواصل مع الإدارة");
    }

    const code = generateSixDigitCode();
    const expiresAt = Date.now() + STAFF_OTP_TTL_MS;
    const codeHash = await sha256Hex(code);
    await ctx.runMutation(internal.staffOtp.storeCodeInternal, {
      email: normEmail,
      userId: user._id,
      codeHash,
      expiresAt,
    });

    // Send the code to the staff member's email via Resend (independent
    // provider, server-side key only — never a Freebuff gateway).
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new ConvexError(
        "خدمة إرسال البريد غير مهيأة — أضف RESEND_API_KEY إلى متغيرات بيئة Convex (Environment Variables) ثم أعد المحاولة",
      );
    }
    const minutes = Math.round(STAFF_OTP_TTL_MS / 60000);
    const fromEmail =
      process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: `تل بغداد للتقنيات الحديثة <${fromEmail}>`,
      to: [normEmail],
      subject: "رمز الدخول إلى لوحة تحكم تل بغداد",
      html: otpEmailHtml(code, minutes),
      text:
        `رمز الدخول إلى لوحة تحكم تل بغداد هو: ${code}\n` +
        `الرمز صالح لمدة ${minutes} دقائق.\n` +
        "إذا لم تطلب هذا الرمز فتجاهل هذه الرسالة.",
    });
    if (error) {
      console.error("[staff-otp] Resend delivery failed:", error);
      throw new ConvexError(
        "تعذر إرسال الرمز إلى بريدك الإلكتروني — حاول مرة أخرى",
      );
    }

    return { ok: true, expiresInMinutes: minutes };
  },
});
