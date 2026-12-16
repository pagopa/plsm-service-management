import {
  pgSchema,
  pgEnum,
  pgTable,
  integer,
  text,
  uuid,
  serial,
  timestamp,
  boolean,
  jsonb,
  index,
  primaryKey,
  unique,
  check,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const test = pgSchema("test");

export const memberStatus = pgEnum("member_status", ["active", "suspended"]);
export const permissionStatus = pgEnum("permission_status", [
  "active",
  "archived",
]);
export const teamStatus = pgEnum("team_status", ["active", "inactive"]);

export const amaAccess = pgTable("ama_access", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  firstname: text().notNull(),
  lastname: text().notNull(),
  email: text().notNull(),
  selfcareAccess: boolean("selfcare_access").default(false),
  legalAccess: boolean("legal_access").default(false),
  createdAt: timestamp({ withTimezone: true })
    .default(sql`now()`)
    .notNull(),
  updatedAt: timestamp({ withTimezone: true })
    .default(sql`now()`)
    .notNull(),
});

export const logs = pgTable(
  "logs",
  {
    id: uuid().defaultRandom().primaryKey(),
    timestamp: timestamp({ withTimezone: true }).notNull(),
    level: text().notNull(),
    service: text().notNull(),
    message: text().notNull(),
    request: text(),
    context: jsonb(),
  },
  (table) => [
    index("idx_logs_request").using("btree", table.request.asc().nullsLast()),
    index("idx_logs_service_level_timestamp_desc").using(
      "btree",
      table.service.asc().nullsLast(),
      table.level.asc().nullsLast(),
      table.timestamp.desc().nullsFirst(),
    ),
    index("idx_logs_timestamp_desc").using(
      "btree",
      table.timestamp.desc().nullsFirst(),
    ),
    check(
      "logs_level_check",
      sql`(level = ANY (ARRAY['DEBUG'::text, 'INFO'::text, 'WARN'::text, 'ERROR'::text, 'FATAL'::text]))`,
    ),
    check(
      "logs_service_check",
      sql`(service = ANY (ARRAY['SMCR'::text, 'AMA'::text]))`,
    ),
  ],
);

export const memberTeams = pgTable(
  "member_teams",
  {
    memberId: integer()
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.memberId, table.teamId],
      name: "member_teams_pkey",
    }),
  ],
);

export const members = pgTable(
  "members",
  {
    id: integer()
      .primaryKey()
      .generatedAlwaysAsIdentity({ name: "users_id_seq" }),
    authSubject: text(),
    firstname: text().notNull(),
    lastname: text().notNull(),
    email: text().notNull(),
    status: memberStatus().default("active").notNull(),
    createdAt: timestamp({ withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    unique("members_auth_subject_key").on(table.authSubject),
    unique("members_email_key").on(table.email),
  ],
);

export const permissions = pgTable(
  "permissions",
  {
    id: serial().primaryKey(),
    code: text().notNull(),
    name: text().notNull(),
    description: text(),
    status: permissionStatus().default("active").notNull(),
    createdAt: timestamp({ withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp({ withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [unique("permissions_code_key").on(table.code)],
);

export const teamPermissions = pgTable(
  "team_permissions",
  {
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    permissionId: integer()
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    createdAt: timestamp({ withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.teamId, table.permissionId],
      name: "team_permissions_pkey",
    }),
  ],
);

export const teams = pgTable(
  "teams",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    slug: text().notNull(),
    description: text(),
    department: text(),
    createdByMemberId: integer().references(() => members.id, {
      onDelete: "set null",
    }),
    status: teamStatus().default("inactive").notNull(),
    createdAt: timestamp()
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    unique("teams_name_key").on(table.name),
    unique("teams_slug_key").on(table.slug),
  ],
);

// ─── Enti aggregatori (SMION-920, epica SMION-781) ───────────────────────────
// Versione su DB di AGGREGATORS_DATABASE di config_increment.py. Le legge e le
// scrive solo il FE (form 922, selezione 921, raccordo 932): la function
// sm-aggregator-fn riceve l'aggregatore nella richiesta di /parse.

export const aggregators = pgTable(
  "aggregators",
  {
    id: integer().primaryKey().generatedByDefaultAsIdentity(),
    description: text().notNull(),
    taxCode: varchar("tax_code", { length: 11 }).notNull(),
    institutionType: text("institution_type").notNull(),
    origin: text().notNull(),
    originId: text("origin_id").notNull(),
    address: text().notNull(),
    city: text().notNull(),
    zipCode: varchar("zip_code", { length: 5 }).notNull(),
    county: varchar({ length: 2 }).notNull(),
    country: varchar({ length: 2 }).default("IT").notNull(),
    digitalAddress: text("digital_address").notNull(),
    istatCode: varchar("istat_code", { length: 6 }).notNull(),
    // 6 caratteri (codice univoco ufficio PA, es. MIM) o 7 (codice SDI dei GPU)
    recipientCode: varchar("recipient_code", { length: 7 }).notNull(),
    vatNumber: varchar("vat_number", { length: 11 }).notNull(),
    // Override manuale: il controllo vero è a runtime con l'API Selfcare (SMION-921)
    hasDoubleProfile: boolean("has_double_profile").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    unique("aggregators_tax_code_key").on(table.taxCode),
    check(
      "aggregators_recipient_code_length_check",
      sql`char_length(${table.recipientCode}) BETWEEN 6 AND 7`,
    ),
  ],
);

export const aggregatorUsers = pgTable(
  "aggregator_users",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    aggregatorId: integer("aggregator_id")
      .notNull()
      .references(() => aggregators.id, { onDelete: "cascade" }),
    taxCode: varchar("tax_code", { length: 16 }).notNull(),
    name: text().notNull(),
    surname: text().notNull(),
    email: text().notNull(),
    role: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    unique("aggregator_users_aggregator_tax_code_key").on(
      table.aggregatorId,
      table.taxCode,
    ),
    check(
      "aggregator_users_role_check",
      sql`${table.role} IN ('MANAGER', 'DELEGATE')`,
    ),
  ],
);

// ─── Invii dell'increment (SMION-932) ────────────────────────────────────────
// Deduplica gli invii a Selfcare: una riga per payload (hash SHA-256 del JSON),
// acquisita in modo atomico prima di chiamare /submit della function.
// Stati che bloccano un nuovo invio: IN_PROGRESS, SENT, UNKNOWN (esito incerto,
// va verificato su Selfcare e sbloccato a mano). FAILED e MOCKED lo consentono.
// ON DELETE RESTRICT: un aggregatore con invii registrati non si cancella,
// altrimenti sparirebbe la deduplica e lo stesso payload ripartirebbe.

export const aggregatorIncrementSubmissions = pgTable(
  "aggregator_increment_submissions",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    aggregatorId: integer("aggregator_id")
      .notNull()
      .references(() => aggregators.id, { onDelete: "restrict" }),
    payloadHash: varchar("payload_hash", { length: 64 }).notNull(),
    status: text().notNull(),
    aggregatesCount: integer("aggregates_count"),
    fnStatus: integer("fn_status"),
    fnError: text("fn_error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    unique("aggregator_increment_submissions_payload_hash_key").on(
      table.payloadHash,
    ),
    check(
      "aggregator_increment_submissions_status_check",
      sql`${table.status} IN ('IN_PROGRESS', 'SENT', 'MOCKED', 'FAILED', 'UNKNOWN')`,
    ),
  ],
);
