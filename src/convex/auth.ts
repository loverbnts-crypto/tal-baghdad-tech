// THIS FILE IS READ ONLY. Do not touch this file unless you are correctly adding a new auth provider in accordance to the vly auth documentation
//
// Auth providers (in priority order):
//  - `password`  — email + password sign in / sign up. The primary account
//                  flow for the storefront (hashed with Scrypt via Lucia).
//  - `email-otp` — one-time code sent by email. Kept registered so existing
//                  OTP-created accounts (including staff/admins) can still
//                  sign in while password adoption rolls out.
//  - `anonymous` — the storefront guest login.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { Password } from "@convex-dev/auth/providers/Password";
import { emailOtp } from "./auth/emailOtp";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password, emailOtp, Anonymous],
});
