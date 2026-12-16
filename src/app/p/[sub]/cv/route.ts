import { NextResponse } from "next/server";
import { getPublishedPortfolio } from "@/lib/portfolio/public";
import { getAsset } from "@/lib/portfolio/repo";
import { getFile } from "@/lib/storage";

/**
 * EDT-10: alamat CV yang stabil, `nama.portofolioku.id/cv`.
 * Mengganti file CV hanya mengganti isi; alamat ini tetap sama.
 */
export async function GET(_request: Request, { params }: RouteContext<"/p/[sub]/cv">) {
  const { sub } = await params;
  if (!/^[a-z0-9-]{3,30}$/.test(sub)) return notFound();
  const data = await getPublishedPortfolio(sub);
  const assetId = data?.content.contact.cv_asset_id;
  if (!data || !assetId) return notFound();
  const asset = await getAsset(assetId);
  if (!asset || asset.kind !== "pdf") return notFound();
  const file = await getFile(asset.originalKey);
  if (!file) return notFound();

  const name = data.content.profile.name.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "portofolio";
  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(file.byteLength),
      "Content-Disposition": `inline; filename="CV-${name}.pdf"`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      // Pendek, supaya CV baru cepat terlihat setelah terbit.
      "Cache-Control": "public, max-age=60",
    },
  });
}

function notFound() {
  return new NextResponse("Tidak ditemukan", { status: 404 });
}
