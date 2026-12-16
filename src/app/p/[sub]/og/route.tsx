import { ImageResponse } from "next/og";
import sharp from "sharp";
import { displayUrlFor } from "@/lib/env";
import { getPublishedPortfolio } from "@/lib/portfolio/public";
import { getAsset } from "@/lib/portfolio/repo";
import { getFile } from "@/lib/storage";

/**
 * PUB-03: gambar Open Graph otomatis dari nama, judul, dan foto.
 * Dipakai pratinjau link di WhatsApp dan LinkedIn. Satori tidak membaca token Tailwind,
 * jadi nilai token ditulis di sini: tinta #0A0A0A, latar #FFFFFF, teks sekunder putih 64%.
 */
const TINTA = "#0A0A0A";
const LATAR = "#FFFFFF";
const SEKUNDER = "rgba(255,255,255,0.64)";
const GARIS = "rgba(255,255,255,0.2)";

export async function GET(_request: Request, { params }: RouteContext<"/p/[sub]/og">) {
  const { sub } = await params;
  const data = /^[a-z0-9-]{3,30}$/.test(sub) ? await getPublishedPortfolio(sub) : null;
  if (!data) return new Response("Tidak ditemukan", { status: 404 });
  const { profile } = data.content;
  const photo = profile.photo_asset_id ? await photoDataUrl(profile.photo_asset_id) : null;
  const nameSize = profile.name.length > 24 ? 72 : 96;

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: TINTA, color: LATAR, padding: 72 }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between", paddingRight: photo ? 56 : 0 }}>
          <div style={{ display: "flex", fontSize: 26, color: SEKUNDER, letterSpacing: 0.5 }}>
            {[profile.headline, profile.city].filter(Boolean).join(" · ").toLowerCase() || " "}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: nameSize, lineHeight: 0.95, letterSpacing: -2 }}>{profile.name}</div>
            {profile.bio ? (
              <div style={{ display: "flex", marginTop: 28, fontSize: 30, lineHeight: 1.35, color: SEKUNDER, maxWidth: 680 }}>
                {profile.bio.length > 110 ? `${profile.bio.slice(0, 107)}…` : profile.bio}
              </div>
            ) : null}
          </div>
          <div style={{ display: "flex", borderTop: `1px solid ${GARIS}`, paddingTop: 24, fontSize: 26 }}>{displayUrlFor(sub)}</div>
        </div>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- elemen Satori, bukan DOM
          <img src={photo} width={360} height={486} alt="" style={{ objectFit: "cover", borderRadius: 10 }} />
        ) : null}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
    },
  );
}

/** Satori tidak membaca WebP; varian 800 px diubah ke JPEG di memori. */
async function photoDataUrl(assetId: string): Promise<string | null> {
  const asset = await getAsset(assetId);
  const key = asset?.kind === "image" ? (asset.variants as Record<string, string>)["800"] : undefined;
  const file = key ? await getFile(key) : null;
  if (!file) return null;
  const jpeg = await sharp(file).resize(720, 972, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
  return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
}
