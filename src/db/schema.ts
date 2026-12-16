/**
 * Skema database Portofolioku. Mengikuti PRD bagian "Model data".
 *
 * Aturan:
 * - Uang = integer Rupiah. Waktu = timestamptz (UTC).
 * - Isi portofolio = jsonb, divalidasi Zod di server (tahap 2).
 * - Semua tabel memakai RLS tanpa policy sebagai pengaman tambahan: hanya pemilik
 *   tabel (user database aplikasi) yang bisa membaca. Jangan beri akses ke user lain.
 *
 * Penyesuaian terhadap PRD karena memakai Better Auth:
 * - Password hash disimpan di accounts.password (bukan users.password_hash),
 *   Google ID di accounts.account_id, rahasia TOTP di two_factors.
 * - users.email_verified berupa boolean, bukan timestamp email_verified_at.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => ts("created_at").notNull().defaultNow();
const rupiah = (name: string) => integer(name);

// ---------------------------------------------------------------- enum

export const userRole = pgEnum("user_role", ["user", "support", "admin", "owner"]);
export const portfolioStatus = pgEnum("portfolio_status", ["active", "hidden_by_admin", "deleted"]);
export const assetKind = pgEnum("asset_kind", ["image", "pdf"]);
export const licenseStatus = pgEnum("license_status", ["active", "grace", "expired"]);
export const licenseSource = pgEnum("license_source", ["purchase", "manual", "coupon"]);
export const orderType = pgEnum("order_type", ["first_purchase", "renewal", "reactivation"]);
export const orderStatus = pgEnum("order_status", [
  "pending",
  "paid",
  "expired",
  "failed",
  "refunded",
  "needs_review",
]);
export const paymentEventSource = pgEnum("payment_event_source", ["webhook", "status_api"]);
export const couponType = pgEnum("coupon_type", ["percent", "fixed"]);
export const couponAppliesTo = pgEnum("coupon_applies_to", ["first_purchase", "renewal", "both"]);
export const reminderKind = pgEnum("reminder_kind", ["h7", "h3", "h0", "g1", "g4", "g7", "fallback"]);
export const reminderChannel = pgEnum("reminder_channel", ["email", "whatsapp"]);
export const referrerKind = pgEnum("referrer_kind", ["whatsapp", "linkedin", "direct", "other"]);
export const clickTarget = pgEnum("click_target", ["email", "whatsapp", "cv", "link"]);
export const abuseStatus = pgEnum("abuse_status", ["open", "hidden", "dismissed", "blocked"]);
export const customDomainStatus = pgEnum("custom_domain_status", ["pending", "active", "failed"]);

// ---------------------------------------------------------------- akun (Better Auth)
// Bentuk tabel users, sessions, accounts, verifications, two_factors mengikuti
// skema Better Auth. Nama properti JS harus sama dengan nama field Better Auth.

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(), // selalu huruf kecil (AKN-01)
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  role: userRole("role").notNull().default("user"),
  whatsapp: text("whatsapp"),
  whatsappOptIn: boolean("whatsapp_opt_in").notNull().default(false),
  disabledAt: ts("disabled_at"),
  deletedAt: ts("deleted_at"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}).enableRLS();

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  token: text("token").notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: ts("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("sessions_user").on(t.userId)]).enableRLS();

/** Kredensial login: password (provider "credential", hash Argon2id) dan Google. */
export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: ts("access_token_expires_at"),
  refreshTokenExpiresAt: ts("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("accounts_user").on(t.userId)]).enableRLS();

/** Token verifikasi email dan atur ulang password. */
export const verifications = pgTable("verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}, (t) => [index("verifications_identifier").on(t.identifier)]).enableRLS();

/** TOTP untuk panel admin. */
export const twoFactors = pgTable("two_factors", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  secret: text("secret").notNull(),
  backupCodes: text("backup_codes").notNull(),
  verified: boolean("verified").default(true),
  failedVerificationCount: integer("failed_verification_count").default(0),
  lockedUntil: ts("locked_until"),
}, (t) => [index("two_factors_user").on(t.userId), index("two_factors_secret").on(t.secret)]).enableRLS();

// ---------------------------------------------------------------- template

export const templates = pgTable(
  "templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(), // = nama folder di src/templates
    name: text("name").notNull(),
    description: text("description"),
    professions: text("professions").array().notNull().default(sql`'{}'::text[]`),
    isFree: boolean("is_free").notNull(),
    isDefaultFree: boolean("is_default_free").notNull().default(false),
    firstPrice: rupiah("first_price"),
    renewalPrice: rupiah("renewal_price"),
    strikePrice: rupiah("strike_price"),
    fallbackTemplateId: uuid("fallback_template_id"),
    allowRenewal: boolean("allow_renewal").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    palettes: jsonb("palettes").notNull().default(sql`'[]'::jsonb`),
    fontPairs: jsonb("font_pairs").notNull().default(sql`'[]'::jsonb`),
    supportedSections: text("supported_sections").array().notNull().default(sql`'{}'::text[]`),
    projectLimit: integer("project_limit"),
    createdAt: createdAt(),
  },
  (t) => [
    // Hanya satu template gratis default global.
    uniqueIndex("templates_one_default_free").on(t.isDefaultFree).where(sql`${t.isDefaultFree}`),
  ],
).enableRLS();

/** BR-03: riwayat harga, tidak pernah di-update di tempat. */
export const templatePrices = pgTable("template_prices", {
  id: uuid("id").primaryKey().defaultRandom(),
  templateId: uuid("template_id").notNull().references(() => templates.id),
  firstPrice: rupiah("first_price").notNull(),
  renewalPrice: rupiah("renewal_price").notNull(),
  effectiveFrom: ts("effective_from").notNull().defaultNow(),
  changedBy: uuid("changed_by").references(() => users.id),
}).enableRLS();

// ---------------------------------------------------------------- portofolio

export const portfolios = pgTable("portfolios", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id), // BR-20: satu per pengguna
  subdomain: text("subdomain").notNull().unique(),
  subdomainChangedAt: ts("subdomain_changed_at"), // PUB-01: ganti maksimal 1x per 30 hari
  profession: text("profession"),
  draftContent: jsonb("draft_content").notNull().default(sql`'{}'::jsonb`),
  appliedTemplateId: uuid("applied_template_id").references(() => templates.id),
  isFallbackApplied: boolean("is_fallback_applied").notNull().default(false),
  /** BR-18: template berbayar yang digantikan fallback, untuk dipasang kembali saat diperpanjang. */
  fallbackFromTemplateId: uuid("fallback_from_template_id").references(() => templates.id),
  customDomain: text("custom_domain").unique(),
  customDomainStatus: customDomainStatus("custom_domain_status"),
  publishedVersionId: uuid("published_version_id"),
  firstPublishedAt: ts("first_published_at"),
  status: portfolioStatus("status").notNull().default("active"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}).enableRLS();

/** Snapshot terbit. Tidak pernah di-update. */
export const portfolioVersions = pgTable("portfolio_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
  content: jsonb("content").notNull(),
  templateId: uuid("template_id").notNull().references(() => templates.id),
  themeSnapshot: jsonb("theme_snapshot").notNull(),
  publishedAt: ts("published_at").notNull().defaultNow(),
}).enableRLS();

export const portfolioThemeSettings = pgTable(
  "portfolio_theme_settings",
  {
    portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
    templateId: uuid("template_id").notNull().references(() => templates.id),
    accentKey: text("accent_key"),
    fontPairKey: text("font_pair_key"),
    colorMode: text("color_mode"),
  },
  (t) => [primaryKey({ columns: [t.portfolioId, t.templateId] })],
).enableRLS();

/** PUB-01: subdomain lama dialihkan 90 hari. */
export const subdomainRedirects = pgTable("subdomain_redirects", {
  oldSubdomain: text("old_subdomain").primaryKey(),
  portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
  expiresAt: ts("expires_at").notNull(),
}).enableRLS();

export const assets = pgTable("assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id),
  kind: assetKind("kind").notNull(),
  originalKey: text("original_key").notNull(),
  variants: jsonb("variants").notNull().default(sql`'{}'::jsonb`), // 400/800/1600
  bytes: integer("bytes").notNull(),
  createdAt: createdAt(),
}).enableRLS();

// ---------------------------------------------------------------- lisensi dan order

export const licenses = pgTable(
  "licenses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id),
    templateId: uuid("template_id").notNull().references(() => templates.id),
    startsAt: ts("starts_at").notNull(),
    expiresAt: ts("expires_at").notNull(),
    lockedRenewalPrice: rupiah("locked_renewal_price").notNull(), // BR-05
    statusCache: licenseStatus("status_cache").notNull().default("active"), // BR-14: hanya cache
    source: licenseSource("source").notNull(),
    revokedAt: ts("revoked_at"),
  },
  (t) => [uniqueIndex("licenses_user_template").on(t.userId, t.templateId)], // BR-07
).enableRLS();

export const coupons = pgTable("coupons", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(), // huruf besar
  type: couponType("type").notNull(),
  value: integer("value").notNull(),
  appliesTo: couponAppliesTo("applies_to").notNull(),
  templateIds: uuid("template_ids").array().notNull().default(sql`'{}'::uuid[]`), // kosong = semua
  startsAt: ts("starts_at"),
  endsAt: ts("ends_at"),
  maxUses: integer("max_uses"),
  maxUsesPerUser: integer("max_uses_per_user"),
  isActive: boolean("is_active").notNull().default(true),
}).enableRLS();

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(), // PFK-YYYYMMDD-XXXXXXXX = order_id Midtrans
    userId: uuid("user_id").notNull().references(() => users.id),
    templateId: uuid("template_id").notNull().references(() => templates.id),
    licenseId: uuid("license_id").references(() => licenses.id),
    type: orderType("type").notNull(),
    unitPrice: rupiah("unit_price").notNull(), // BR-04: salinan harga saat dibuat
    couponId: uuid("coupon_id").references(() => coupons.id),
    discount: rupiah("discount").notNull().default(0),
    total: rupiah("total").notNull(),
    status: orderStatus("status").notNull().default("pending"),
    paymentMethod: text("payment_method"),
    snapToken: text("snap_token"),
    snapRedirectUrl: text("snap_redirect_url"),
    paidAt: ts("paid_at"),
    expiresAt: ts("expires_at"),
    /** Akhir masa aktif yang dibayar order ini (untuk invoice dan bukti bayar). */
    periodEndsAt: ts("period_ends_at"),
    invoiceNumber: text("invoice_number").unique(),
    createdAt: createdAt(),
  },
  (t) => [
    // BR-08: maksimal satu order pending per pengguna per template.
    uniqueIndex("orders_one_pending").on(t.userId, t.templateId).where(sql`${t.status} = 'pending'`),
  ],
).enableRLS();

/** Payload webhook mentah untuk audit. */
export const paymentEvents = pgTable("payment_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").references(() => orders.id),
  source: paymentEventSource("source").notNull(),
  rawPayload: jsonb("raw_payload").notNull(),
  signatureValid: boolean("signature_valid").notNull(),
  receivedAt: ts("received_at").notNull().defaultNow(),
}).enableRLS();

/** Dibuat saat order paid (BR-26). */
export const couponRedemptions = pgTable("coupon_redemptions", {
  couponId: uuid("coupon_id").notNull().references(() => coupons.id),
  userId: uuid("user_id").notNull().references(() => users.id),
  orderId: uuid("order_id").primaryKey().references(() => orders.id),
  discount: rupiah("discount").notNull(),
  createdAt: createdAt(),
}).enableRLS();

export const reminders = pgTable(
  "reminders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    licenseId: uuid("license_id").notNull().references(() => licenses.id),
    kind: reminderKind("kind").notNull(),
    channel: reminderChannel("channel").notNull(),
    licenseExpiresAt: ts("license_expires_at").notNull(), // expires_at saat pengingat dijadwalkan
    scheduledFor: ts("scheduled_for").notNull(),
    sentAt: ts("sent_at"),
    cancelledAt: ts("cancelled_at"),
  },
  (t) => [
    uniqueIndex("reminders_no_duplicate").on(t.licenseId, t.kind, t.channel, t.licenseExpiresAt),
  ],
).enableRLS();

// ---------------------------------------------------------------- analitik dan AI

export const pageViews = pgTable(
  "page_views",
  {
    portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
    day: date("day").notNull(),
    visitorHash: text("visitor_hash").notNull(), // ANL-03: tanpa IP mentah
    referrerKind: referrerKind("referrer_kind").notNull(),
    count: integer("count").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.portfolioId, t.day, t.visitorHash, t.referrerKind] })],
).enableRLS();

export const linkClicks = pgTable(
  "link_clicks",
  {
    portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
    day: date("day").notNull(),
    target: clickTarget("target").notNull(),
    count: integer("count").notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.portfolioId, t.day, t.target] })],
).enableRLS();

export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: uuid("user_id").notNull().references(() => users.id),
    day: date("day").notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
).enableRLS();

// ---------------------------------------------------------------- admin

export const abuseReports = pgTable("abuse_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
  reason: text("reason").notNull(),
  reporterEmail: text("reporter_email"),
  status: abuseStatus("status").notNull().default("open"),
  handledBy: uuid("handled_by").references(() => users.id),
  createdAt: createdAt(),
}).enableRLS();

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_logs_entity").on(t.entity, t.entityId)],
).enableRLS();

/** Pengaturan ADM-08. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id),
  updatedAt: ts("updated_at").notNull().defaultNow(),
}).enableRLS();
