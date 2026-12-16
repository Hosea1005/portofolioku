import "server-only";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** Catat aksi admin: siapa, apa, nilai sebelum dan sesudah (PRD: Panel admin). Waktu diisi database. */
export async function audit(
  db: Db | Tx,
  entry: { actorId: string; action: string; entity: string; entityId: string | null; before?: unknown; after?: unknown },
) {
  await db.insert(auditLogs).values({
    actorId: entry.actorId,
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId,
    before: (entry.before ?? null) as object | null,
    after: (entry.after ?? null) as object | null,
  });
}
