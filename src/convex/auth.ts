// Convex Auth providers:
//  - `password`   — email + password sign in / sign up. The primary account
//                   flow for the storefront (hashed with Scrypt via Lucia).
//  - `anonymous`  — the storefront guest login.
//  - `staff-otp`  — ADMIN DASHBOARD ONLY. One-time-code login for staff
//                   (super_admin / admin / employee). Its `authorize`
//                   callback rejects every non-staff account server-side, so
//                   this provider can never sign a customer in. The customer
//                   `password` and `anonymous` providers below are untouched.
//
// The previous Freebuff email-OTP provider (auth.freebuff.app) and the
// Freebuff federated customJwt issuer have been removed: authentication is
// fully local to this project (Convex Auth Password). No third-party auth
// service is used.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { Password } from "@convex-dev/auth/providers/Password";
import { ConvexCredentials } from "@convex-dev/auth/providers/ConvexCredentials";
import { staffOtpAuthorize } from "./staffOtp";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password,
    Anonymous,
    // Admin-only OTP — see src/convex/staffOtp.ts. Isolated from the public
    // customer flows: only staff emails can ever be signed in through it.
    ConvexCredentials({
      id: "staff-otp",
      authorize: staffOtpAuthorize,
    }),
  ],
});
