import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { getAsset, isAssetPublished } from "@/lib/portfolio/repo";
import { getFile } from "@/lib/storage";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Menyajikan gambar atau CV dengan pemeriksaan izin:
 * pemilik selalu boleh; orang lain hanya kalau aset dipakai versi terbit.
 * Aset yang tidak boleh dilihat menghasilkan 404, supaya keberadaannya tidak terungkap.
 */
export async function GET(_request: Request, { params }: RouteContext<"/api/aset/[id]/[size]">) {
  const { id, size } = await params;
  if (!UUID.test(id)) return notFound();
  const asset = await getAsset(id);
  if (!asset) return notFound();

  const user = await getCurrentUser();
  const isOwner = user?.id === asset.userId;
  if (!isOwner && !(await isAssetPublished(id))) return notFound();

  const key = asset.kind === "pdf" ? asset.originalKey : (asset.variants as Record<string, string>)[size];
  if (!key) return notFound();
  const data = await getFile(key);
  if (!data) return notFound();

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": asset.kind === "pdf" ? "application/pdf" : "image/webp",
      "Content-Length": String(data.byteLength),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      ...(asset.kind === "pdf" ? { "Content-Disposition": `inline; filename="cv.pdf"` } : {}),
      // Pemilik: jangan di-cache bersama. Publik: aman di-cache karena id aset tidak pernah dipakai ulang.
      "Cache-Control": isOwner ? "private, no-store" : "public, max-age=86400, immutable",
    },
  });
}

function notFound() {
  return new NextResponse("Tidak ditemukan", { status: 404 });
}
