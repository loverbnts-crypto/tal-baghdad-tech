import { badRequest } from "./errors.js";
export function validate(schema, data) {
    const result = schema.safeParse(data);
    if (!result.success) {
        throw badRequest("بيانات غير صحيحة — تحقق من الحقول المطلوبة", "validation_error", result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })));
    }
    return result.data;
}
/** Validate optional query params (strings) with a Zod schema. */
export function validateQuery(schema, query) {
    return validate(schema, query ?? {});
}
