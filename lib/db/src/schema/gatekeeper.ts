import { sql } from "drizzle-orm";
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, unique, uuid, foreignKey } from "drizzle-orm/pg-core";

export const sites = pgTable("sites", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("America/Toronto"),
  greenLightResetSeconds: integer("green_light_reset_seconds").notNull().default(2),
  lowBatteryAlarmPercent: integer("low_battery_alarm_percent").notNull().default(20),
  isTest: boolean("is_test").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("sites_green_light_reset_check", sql`${t.greenLightResetSeconds} BETWEEN 1 AND 30`),
  check("sites_low_battery_alarm_check", sql`${t.lowBatteryAlarmPercent} BETWEEN 5 AND 50`),
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  googleSub: text("google_sub").unique(),
  displayName: text("display_name").notNull().default(""),
  role: text("role").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  check("users_role_check", sql`${t.role} IN ('SUPER_ADMIN','SITE_ADMIN','SUPERVISOR','GATE_OPERATOR','VIEWER')`),
  check("users_email_lowercase", sql`${t.email} = lower(${t.email})`),
]);

export const userSites = pgTable("user_sites", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.userId, t.siteId] })]);

export const workers = pgTable("workers", {
  id: uuid("id").defaultRandom().primaryKey(),
  siteId: uuid("site_id").notNull().references(() => sites.id),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  employer: text("company").notNull(),
  employeeId: text("employee_id").notNull(),
  emergencyName: text("emergency_name").notNull(),
  emergencyNumber: text("emergency_number").notNull(),
  isTest: boolean("is_test").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("workers_site_employee_id_unique").on(t.siteId, t.employeeId),
  unique("workers_id_site_unique").on(t.id, t.siteId),
  index("workers_site_idx").on(t.siteId),
]);

export const credentials = pgTable("credentials", {
  id: uuid("id").defaultRandom().primaryKey(),
  siteId: uuid("site_id").notNull().references(() => sites.id),
  workerId: uuid("worker_id").notNull(),
  kind: text("kind").notNull(),
  identifier: text("identifier").notNull(),
  isTest: boolean("is_test").notNull().default(true),
  verificationStatus: text("verification_status").notNull().default("UNVERIFIED"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("credentials_site_kind_identifier_unique").on(t.siteId, t.kind, t.identifier),
  foreignKey({ columns: [t.workerId, t.siteId], foreignColumns: [workers.id, workers.siteId], name: "credentials_worker_site_fk" }),
  check("credentials_kind_check", sql`${t.kind} IN ('RFID','BLE')`),
  check("credentials_unverified_check", sql`${t.verificationStatus} = 'UNVERIFIED'`),
  index("credentials_worker_idx").on(t.workerId),
]);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actor: uuid("actor").notNull().references(() => users.id),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: uuid("entity_id").notNull(),
  // Only structural references; never credential identifiers or emergency contact details.
  details: jsonb("details").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const webSessions = pgTable("web_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("web_sessions_expiry_idx").on(t.expiresAt)]);
