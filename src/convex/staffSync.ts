/**
 * Staff-role sync policy (pure — no Convex imports) shared by the
 * `employees.syncStaffRole` mutation and its security tests.
 *
 * The rule: a regular (customer / guest) session can NEVER elevate itself to
 * a staff role through this function. Staff roles are granted only by:
 *   - a Super Admin (employees.addEmployee / changeRole / admin.ensureFirstAdmin
 *     bootstrap), or
 *   - the staff-otp flow, which verifies the email via a one-time code and
 *     only signs in accounts whose stored role is ALREADY staff.
 *
 * The previous implementation had a branch that promoted a customer to
 * admin/employee whenever a pre-created employee record shared the same
 * email. That was exploitable: the customer `password` provider has no email
 * verification, so any caller who signed in (or registered) with an email
 * that matched an employee record got elevated without ever passing the OTP
 * gate. That branch has been removed entirely — promotion through this
 * function is now structurally impossible.
 */

export type StaffSyncInput = {
  /** Whether the caller's users doc already carries a staff role. */
  isStaff: boolean;
};

export type StaffSyncOutcome = {
  /** Whether the caller is (or already was) staff. */
  matched: boolean;
  /** Role to apply — always null: this function never changes roles. */
  role: string | null;
  /** Whether the handler should refresh the lastLogin timestamp. */
  lastLogin: boolean;
};

export function computeStaffSyncOutcome(
  input: StaffSyncInput,
): StaffSyncOutcome {
  if (input.isStaff) {
    // Already staff (e.g. signed in through the staff-otp flow): refresh the
    // lastLogin marker, never touch the role.
    return { matched: true, role: null, lastLogin: true };
  }
  // A customer is never promoted by this function — under any circumstance.
  return { matched: false, role: null, lastLogin: false };
}
