export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function trimmedRecord(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  return Object.fromEntries(Object.entries(input).map(([key, value]) => [
    key, typeof value === "string" ? value.trim() : value,
  ]));
}

export function normalizeIdentifier(kind: "RFID" | "BLE", value: string): string {
  const identifier = value.trim();
  if (kind === "BLE") {
    if (!/^(?:[a-fA-F0-9]{12}|(?:[a-fA-F0-9]{2}:){5}[a-fA-F0-9]{2}|(?:[a-fA-F0-9]{2}-){5}[a-fA-F0-9]{2})$/.test(identifier)) {
      throw new HttpError(400, "INVALID_BLE_MAC", "Enter 12 hexadecimal digits, optionally separated into pairs by colons or hyphens.");
    }
    return identifier.replace(/[:-]/g, "").toUpperCase();
  }
  if (!/^[a-zA-Z0-9:_-]{1,128}$/.test(identifier)) {
    throw new HttpError(400, "INVALID_RFID_ID", "Use letters, digits, colons, underscores or hyphens for the RFID identifier.");
  }
  return identifier;
}

export function validatePhone(phone: string): void {
  if (phone.replace(/\D/g, "").length < 7) {
    throw new HttpError(400, "INVALID_EMERGENCY_PHONE", "Emergency phone number must contain at least 7 digits.");
  }
}

export function validateTimezone(timezone: string): void {
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone }).format();
  } catch {
    throw new HttpError(400, "INVALID_TIMEZONE", "Enter a valid IANA time zone, such as America/Toronto.");
  }
}
