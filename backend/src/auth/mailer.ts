/**
 * auth/mailer.ts — OTP email delivery.
 *
 * Uses Resend when RESEND_API_KEY is set (production). Without a key the
 * code is logged to the server console ONLY in non-production environments
 * (never in production — there the OTP would be undeliverable, so the
 * request fails closed with a clear message).
 */
import { Resend } from "resend";
import type { Logger } from "../common/logger.js";

export interface Mailer {
  sendOtp(email: string, code: string): Promise<void>;
}

export function createMailer(opts: { resendApiKey?: string; fromEmail: string; nodeEnv: string; logger: Logger }): Mailer {
  const resend = opts.resendApiKey ? new Resend(opts.resendApiKey) : null;

  return {
    async sendOtp(email, code) {
      if (resend) {
        const { error } = await resend.emails.send({
          from: opts.fromEmail,
          to: email,
          subject: "رمز الدخول — تل بغداد للتقنيات الحديثة",
          html: `
            <div dir="rtl" style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
              <h2 style="color:#B8860B;">تل بغداد للتقنيات الحديثة</h2>
              <p>رمز الدخول الخاص بك إلى لوحة التحكم:</p>
              <p style="font-size: 32px; letter-spacing: 8px; font-weight: bold; color:#111;">${code}</p>
              <p style="color:#666; font-size: 13px;">الرمز صالح لمدة 10 دقائق ولا تشاركه مع أي شخص.</p>
            </div>`,
        });
        if (error) throw new Error(`resend: ${error.message}`);
        return;
      }

      if (opts.nodeEnv === "production") {
        throw new Error("RESEND_API_KEY is not configured — cannot deliver OTP email in production");
      }
      // Development: expose the code in the server log so the flow can be
      // exercised without an email provider. Never in production.
      opts.logger.info(`[dev-mailer] OTP for ${email}: ${code}`);
    },
  };
}
