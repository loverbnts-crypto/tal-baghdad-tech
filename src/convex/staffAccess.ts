/**
 * Staff suspension policy (pure — no Convex imports) shared by every staff
 * authorization guard, the staff-OTP flow, and the security tests
 * (src/scripts/verify-staff-suspension.ts).
 *
 * The rule: a staff account (super_admin / admin / employee) whose
 * `suspendedAt` timestamp is set is NOT active — it can never request an OTP,
 * redeem a code, or use any staff endpoint, even with an old session/token.
 *
 * `suspendedAt` is written by employees.suspend and cleared by
 * employees.activate. The field already exists in the schema, so nothing in
 * this module requires a schema change.
 */

import { isStaffRole, type Role } from "./roles";

type MaybeUser = {
  role?: Role | null | undefined;
  suspendedAt?: number | null | undefined;
};

/** Whether a user doc is marked suspended (suspendedAt set to a timestamp). */
export function isStaffSuspended(user: MaybeUser | null | undefined): boolean {
  return (
    !!user &&
    user.suspendedAt !== undefined &&
    user.suspendedAt !== null
  );
}

/** Whether a user doc is an ACTIVE staff member (staff role AND not suspended). */
export function isStaffActive(user: MaybeUser | null | undefined): boolean {
  if (!user) return false;
  if (!isStaffRole(user.role)) return false;
  return !isStaffSuspended(user);
}

export type StaffAccessState = "active" | "not_staff" | "suspended";

/** The exact server-side gate every staff guard and the OTP flow applies. */
export function staffAccessState(
  user: MaybeUser | null | undefined,
): StaffAccessState {
  if (!user || !isStaffRole(user.role)) return "not_staff";
  if (isStaffSuspended(user)) return "suspended";
  return "active";
}
