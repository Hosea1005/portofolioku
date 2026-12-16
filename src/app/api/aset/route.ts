import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { makeVariants } from "@/lib/portfolio/images";
import { insertAsset } from "@/lib/portfolio/repo";
import { cvKey, imageKey, sniffType, uploadProblem, type UploadKind } from "@/lib/portfolio/upload-rules";
import { putFile } from "@/lib/storage";

/**
 * Unggah foto (EDT-06) atau CV (EDT-10). Hanya pengguna yang login.
 * File disimpan di disk lokal lewat src/lib/storage.ts, tidak pernah di folder public.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "auth" }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const kind = (form?.get("kind") === "pdf" ? "pdf" : "image") as UploadKind;
  if (!(file instanceof File)) return NextResponse.json({ error: "empty" }, { status: 400 });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const sniffed = sniffType(bytes.subarray(0, 16));
  const problem = uploadProblem(kind, sniffed ?? "unknown", bytes.byteLength);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  const id = randomUUID();
  if (kind === "pdf") {
    const key = cvKey(user.id, id);
    await putFile(key, bytes);
    await insertAsset({ id, userId: user.id, kind: "pdf", originalKey: key, variants: {}, bytes: bytes.byteLength });
    return NextResponse.json({ id, kind });
  }

  let processed: Awaited<ReturnType<typeof makeVariants>>;
  try {
    processed = await makeVariants(bytes);
  } catch {
    return NextResponse.json({ error: "imageBroken" }, { status: 400 });
  }
  const variants: Record<string, string> = {};
  let stored = 0;
  for (const v of processed.variants) {
    const key = imageKey(user.id, id, v.size);
    await putFile(key, v.data);
    variants[String(v.size)] = key;
    stored += v.data.byteLength;
  }
  // File asli tidak disimpan: versi 1600 px sudah bebas EXIF dan menjadi "original".
  await insertAsset({ id, userId: user.id, kind: "image", originalKey: variants["1600"], variants, bytes: stored });
  return NextResponse.json({ id, kind, width: processed.width, height: processed.height });
}
