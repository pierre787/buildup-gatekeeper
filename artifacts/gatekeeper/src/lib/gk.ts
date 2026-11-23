import type { Role, SessionUser } from '@workspace/api-client-react';

export type FieldErrors = Record<string, string>;

export interface ErrInfo {
  status?: number;
  message: string;
  fields: FieldErrors;
  network: boolean;
}

export function errInfo(e: unknown): ErrInfo {
  const x = (e ?? {}) as { status?: number; data?: unknown; message?: string; name?: string };
  const d = x.data && typeof x.data === 'object' ? (x.data as Record<string, unknown>) : {};
  const fields: FieldErrors = {};
  const raw = d.fields ?? d.errors ?? d.details ?? d.issues;
  if (Array.isArray(raw)) {
    for (const it of raw) {
      if (it && typeof it === 'object') {
        const o = it as Record<string, unknown>;
        const path = Array.isArray(o.path) ? String(o.path[0] ?? '') : String(o.path ?? o.field ?? '');
        if (path && typeof o.message === 'string') fields[path] = o.message;
      }
    }
  } else if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof v === 'string') fields[k] = v;
      else if (Array.isArray(v) && typeof v[0] === 'string') fields[k] = v[0];
    }
  }
  const network = x.status === undefined && (x.name === 'TypeError' || /fetch|network/i.test(x.message ?? ''));
  const msg =
    typeof d.message === 'string' ? d.message : typeof d.error === 'string' ? d.error : undefined;
  let message = msg ?? x.message ?? 'Unexpected error.';
  if (network) message = 'Cannot reach the GateKeeper API. Check the connection and try again.';
  else if (x.status === 403 && !msg) message = 'Your account is not permitted to do this.';
  else if (x.status === 409 && !msg) message = 'This record already exists.';
  return { status: x.status, message, fields, network };
}

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Super administrator',
  SITE_ADMIN: 'Site administrator',
  SUPERVISOR: 'Supervisor',
  GATE_OPERATOR: 'Gate operator',
  VIEWER: 'Viewer',
};

export const isSuper = (u?: SessionUser | null) => u?.role === 'SUPER_ADMIN';

export function canEnroll(u: SessionUser | null | undefined, siteId: string) {
  if (!u || !siteId) return false;
  if (u.role === 'SUPER_ADMIN') return true;
  return (u.role === 'SITE_ADMIN' || u.role === 'GATE_OPERATOR') && u.siteIds.includes(siteId);
}

/* ---------- validation, mirrors API schemas ---------- */
const RFID_RE = /^[A-Za-z0-9:_-]{1,128}$/;
const BLE_PLAIN = /^[0-9A-Fa-f]{12}$/;
const BLE_SEP = /^[0-9A-Fa-f]{2}([:-])[0-9A-Fa-f]{2}(\1[0-9A-Fa-f]{2}){4}$/;
const PHONE_RE = /^[+0-9(). -]{7,35}$/;

export function req(v: string, label: string, max: number, min = 1): string | undefined {
  const t = v.trim();
  if (t.length < min) return min > 1 ? `${label} needs at least ${min} characters.` : `${label} is required.`;
  if (t.length > max) return `${label} must be ${max} characters or fewer (currently ${t.length}).`;
  return undefined;
}

export function validateIdentifier(kind: 'RFID' | 'BLE', v: string): string | undefined {
  const t = v.trim();
  if (!t) return kind === 'RFID' ? 'Enter the RFID card number.' : 'Enter the BLE tag MAC address.';
  if (kind === 'RFID') {
    if (t.length > 128) return 'RFID identifiers are limited to 128 characters.';
    if (!RFID_RE.test(t)) return 'Use letters, digits, colon, underscore or hyphen only. Leading zeros are kept.';
    return undefined;
  }
  if (!BLE_PLAIN.test(t) && !BLE_SEP.test(t))
    return 'Use 12 hex digits (AABBCCDDEEFF) or six pairs separated by colons or hyphens (AA:BB:CC:DD:EE:FF).';
  return undefined;
}

export const normalizeIdentifier = (kind: 'RFID' | 'BLE', v: string) =>
  kind === 'BLE' ? v.trim().toUpperCase() : v.trim();

export function validatePhone(v: string): string | undefined {
  const t = v.trim();
  if (!t) return 'Emergency contact number is required.';
  if (t.length > 35) return 'Phone numbers are limited to 35 characters.';
  if (!PHONE_RE.test(t)) return 'Use digits, spaces and + ( ) . - only.';
  if ((t.match(/\d/g) ?? []).length < 7) return 'Enter at least 7 digits.';
  return undefined;
}

export const WORKER_FIELDS = [
  ['firstName', 'First name', 100],
  ['lastName', 'Last name', 100],
  ['employer', 'Employer', 200],
  ['employeeId', 'Employee ID', 80],
  ['emergencyName', 'Emergency contact name', 150],
] as const;

export function fmtDate(s: string) {
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
