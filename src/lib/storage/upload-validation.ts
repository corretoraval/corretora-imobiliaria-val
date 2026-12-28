import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import type { StorageProvider } from "./types";
import {
  isAllowedImageMimeType,
  MAX_UPLOAD_SIZE_BYTES,
  normalizeMimeType,
} from "./upload-constants";

type AllowedImageMimeType = "image/jpeg" | "image/png" | "image/webp";

export { isAllowedImageMimeType, MAX_UPLOAD_SIZE_BYTES, normalizeMimeType };

/**
 * Inspects file magic bytes to verify the payload actually matches JPEG, PNG, or WebP,
 * preventing MIME spoofing on multipart uploads.
 */
export function detectImageMimeFromBuffer(
  buffer: Uint8Array,
): AllowedImageMimeType | null {
  if (buffer.length < 12) {
    // JPEG can technically be smaller than 12 bytes only if corrupt, 3+ bytes for SOI+marker
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return "image/jpeg";
    }
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export async function requireAdminUploadSession(): Promise<boolean> {
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin";
}

type ValidatedSignedUploadPayload = {
  filename: string;
  contentType: AllowedImageMimeType;
  size: number;
};

function validateSignedUploadPayload(
  body: unknown,
):
  | { ok: true; data: ValidatedSignedUploadPayload }
  | { ok: false; status: number; error: string } {
  const record =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};

  const filename =
    typeof record.filename === "string" ? record.filename.trim() : "";
  const rawContentType =
    typeof record.contentType === "string" ? record.contentType : "";
  const contentType = normalizeMimeType(rawContentType);

  if (!filename || !contentType) {
    return {
      ok: false,
      status: 400,
      error: "Filename and content type are required",
    };
  }

  if (!isAllowedImageMimeType(contentType)) {
    return {
      ok: false,
      status: 400,
      error:
        "Tipo de arquivo inválido. Aceitos apenas: image/jpeg, image/png e image/webp.",
    };
  }

  const size = record.size;
  if (typeof size !== "number" || !Number.isFinite(size) || size <= 0) {
    return {
      ok: false,
      status: 400,
      error: "Tamanho do arquivo inválido ou não informado.",
    };
  }

  if (size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      ok: false,
      status: 413,
      error: "Arquivo muito grande. O tamanho máximo permitido é 10 MB.",
    };
  }

  return {
    ok: true,
    data: {
      filename,
      contentType,
      size,
    },
  };
}

export async function createSignedUploadResponse(
  provider: StorageProvider,
  body: unknown,
) {
  const validated = validateSignedUploadPayload(body);
  if (!validated.ok) {
    return NextResponse.json(
      { error: validated.error },
      { status: validated.status },
    );
  }

  if (!provider.createSignedUploadUrl) {
    return NextResponse.json(
      {
        ok: false,
        directUpload: false,
        error:
          "Signed upload URLs are not supported by the current storage provider",
      },
      { status: 200 },
    );
  }

  const signed = await provider.createSignedUploadUrl(
    validated.data.filename,
    validated.data.contentType,
  );

  return NextResponse.json({
    ok: true,
    directUpload: true,
    url: signed.url,
    path: signed.path,
    uploadUrl: signed.uploadUrl,
    maxSizeBytes: MAX_UPLOAD_SIZE_BYTES,
  });
}
