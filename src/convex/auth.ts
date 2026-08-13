// Convex Auth providers:
//  - `password`  — email + password sign in / sign up. The primary account
//                  flow for the storefront (hashed with Scrypt via Lucia).
//  - `anonymous` — the storefront guest login.
//
// The previous Freebuff email-OTP provider (auth.freebuff.app) and the
// Freebuff federated customJwt issuer have been removed: authentication is
// fully local to this project (Convex Auth Password). No third-party auth
// service is used.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { Password } from "@convex-dev/auth/providers/Password";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password, Anonymous],
});
