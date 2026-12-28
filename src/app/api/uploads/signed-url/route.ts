import { NextResponse } from "next/server";
import { getStorageProvider } from "@/lib/storage";
import {
  createSignedUploadResponse,
  requireAdminUploadSession,
} from "@/lib/storage/upload-validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!(await requireAdminUploadSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const provider = getStorageProvider();
    const body = await req.json().catch(() => ({}));
    return await createSignedUploadResponse(provider, body);
  } catch (err) {
    console.error("Signed URL creation error:", err);
    return NextResponse.json(
      { error: "Failed to generate signed upload URL" },
      { status: 500 },
    );
  }
}
