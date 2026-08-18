/**
 * common/validate.ts — request-body validation with Zod. Every route
 * validates BEFORE touching a service; invalid input never reaches the DB.
 */
import type { z } from "zod";
import { badRequest } from "./errors.js";

export function validate<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw badRequest(
      "بيانات غير صحيحة — تحقق من الحقول المطلوبة",
      "validation_error",
      result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return result.data;
}

/** Validate optional query params (strings) with a Zod schema. */
export function validateQuery<T>(schema: z.ZodType<T>, query: unknown): T {
  return validate(schema, query ?? {});
}
