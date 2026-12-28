import { NextResponse } from "next/server";
import { getStorageProvider } from "@/lib/storage";
import {
  createSignedUploadResponse,
  detectImageMimeFromBuffer,
  isAllowedImageMimeType,
  MAX_UPLOAD_SIZE_BYTES,
  normalizeMimeType,
  requireAdminUploadSession,
} from "@/lib/storage/upload-validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!(await requireAdminUploadSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const provider = getStorageProvider();
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      return await createSignedUploadResponse(provider, body);
    }

    const rawLength = req.headers.get("content-length");
    if (rawLength) {
      const parsedLength = Number(rawLength);
      if (
        Number.isFinite(parsedLength) &&
        parsedLength > MAX_UPLOAD_SIZE_BYTES + 64 * 1024
      ) {
        return NextResponse.json(
          {
            error: "Arquivo muito grande. O tamanho máximo permitido é 10 MB.",
          },
          { status: 413 },
        );
      }
    }

    const form = await req.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    const normalizedType = normalizeMimeType(file.type || "");
    if (!isAllowedImageMimeType(normalizedType)) {
      return NextResponse.json(
        {
          error:
            "Tipo de arquivo inválido. Aceitos apenas: image/jpeg, image/png e image/webp.",
        },
        { status: 400 },
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { error: "Arquivo vazio não é permitido." },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Arquivo muito grande. O tamanho máximo permitido é 10 MB." },
        { status: 413 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_UPLOAD_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Arquivo muito grande. O tamanho máximo permitido é 10 MB." },
        { status: 413 },
      );
    }

    const buffer = Buffer.from(arrayBuffer);
    const detectedMime = detectImageMimeFromBuffer(buffer);
    if (!detectedMime || detectedMime !== normalizedType) {
      return NextResponse.json(
        {
          error:
            "Conteúdo do arquivo inválido ou incompatível com o tipo declarado (JPG, PNG ou WebP).",
        },
        { status: 400 },
      );
    }

    const filename = `${Date.now()}-${file.name}`.replace(
      /[^a-zA-Z0-9.\-_]/g,
      "_",
    );
    const uploaded = await provider.uploadFile(buffer, filename, detectedMime);
    return NextResponse.json({
      ok: true,
      url: uploaded.url,
      path: uploaded.path,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
