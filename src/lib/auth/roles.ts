/**
 * Peran dan izin panel admin (PRD: Panel admin > Peran).
 * Fungsi murni. Setiap endpoint admin wajib memanggil `can()` di server,
 * bukan hanya menyembunyikan tombol di UI.
 */
export const ROLES = ["user", "support", "admin", "owner"] as const;
export type Role = (typeof ROLES)[number];

export type AdminAction =
  | "panel.view"
  | "users.view"
  | "orders.view"
  | "licenses.view"
  | "moderation.manage"
  | "templates.manage"
  | "prices.manage"
  | "coupons.manage"
  | "licenses.manage"
  | "users.manage"
  | "settings.manage"
  | "admins.manage"
  | "payment_keys.manage";

const SUPPORT: readonly AdminAction[] = [
  "panel.view",
  "users.view",
  "orders.view",
  "licenses.view",
  "moderation.manage",
];

const ADMIN: readonly AdminAction[] = [
  ...SUPPORT,
  "templates.manage",
  "prices.manage",
  "coupons.manage",
  "licenses.manage",
  "users.manage",
  "settings.manage",
];

const OWNER: readonly AdminAction[] = [...ADMIN, "admins.manage", "payment_keys.manage"];

const PERMISSIONS: Record<Role, readonly AdminAction[]> = {
  user: [],
  support: SUPPORT,
  admin: ADMIN,
  owner: OWNER,
};

export function can(role: Role, action: AdminAction): boolean {
  return PERMISSIONS[role].includes(action);
}

/** Peran yang boleh membuka /admin sama sekali. Selain ini mendapat 404. */
export function isStaff(role: Role): boolean {
  return can(role, "panel.view");
}
