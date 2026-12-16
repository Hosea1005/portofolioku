import { isStaff, type Role } from "./roles";

export type GateDecision = "allow" | "not_found" | "redirect_mfa";

export function isAdminPath(path: string): boolean {
  return path === "/admin" || path.startsWith("/admin/") || path === "/api/admin" || path.startsWith("/api/admin/");
}

/**
 * Keputusan proxy untuk /admin dan /api/admin. Fungsi murni supaya bisa dites.
 * Siapa pun yang bukan staf mendapat 404, bukan 403 (PRD: Kriteria penerimaan admin).
 */
export function adminGate(input: { path: string; role: Role | null; twoFactorEnabled: boolean }): GateDecision {
  if (!input.role || !isStaff(input.role)) return "not_found";
  if (input.twoFactorEnabled) return "allow";
  if (input.path === "/admin/2fa") return "allow";
  if (input.path.startsWith("/api/")) return "not_found";
  return "redirect_mfa";
}
