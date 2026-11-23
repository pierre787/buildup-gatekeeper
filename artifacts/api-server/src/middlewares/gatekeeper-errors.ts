import type { ErrorRequestHandler } from "express";
import { HttpError } from "../lib/gatekeeper/domain";

export const gatekeeperErrors: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.code, message: error.message }); return;
  }
  if (error.name === "ZodError") {
    // Do not echo submitted values, identities or emergency details.
    res.status(400).json({
      error: "VALIDATION_ERROR", message: "Please check the required fields and formats.",
      fields: (error.issues || []).map((issue: { path: (string | number)[]; message: string }) => ({
        field: issue.path.join("."), message: issue.message,
      })),
    }); return;
  }
  const databaseError = error.cause?.code ? error.cause : error;
  if (databaseError.code === "23505") {
    const constraint = String(databaseError.constraint);
    const code = constraint.includes("employee") ? "EMPLOYEE_ID_EXISTS"
      : constraint.includes("credentials") ? "CREDENTIAL_ALREADY_ASSIGNED"
      : constraint.includes("email") ? "ACCOUNT_ALREADY_APPROVED" : "DUPLICATE_RECORD";
    res.status(409).json({ error: code, message: {
      EMPLOYEE_ID_EXISTS: "This employee ID already exists in the selected site.",
      CREDENTIAL_ALREADY_ASSIGNED: "This credential is already assigned in the selected site.",
      ACCOUNT_ALREADY_APPROVED: "This email is already approved.",
      DUPLICATE_RECORD: "A record with this identifier already exists.",
    }[code] }); return;
  }
  if (databaseError.code === "23503") {
    res.status(400).json({ error: "INVALID_REFERENCE", message: "A selected record no longer exists. Refresh and try again." }); return;
  }
  if (error.type === "entity.parse.failed") {
    res.status(400).json({ error: "INVALID_JSON", message: "A valid JSON request is required." }); return;
  }
  if (error.type === "entity.too.large") {
    res.status(413).json({ error: "REQUEST_TOO_LARGE", message: "The request is too large." }); return;
  }
  // Database errors can contain contact details and identifiers in their SQL/parameters.
  req.log.error({ errorType: error.name, errorCode: databaseError.code || "UNKNOWN" }, "Gatekeeper request failed");
  res.status(500).json({ error: "INTERNAL_ERROR", message: "The request could not be completed. Please try again." });
};
