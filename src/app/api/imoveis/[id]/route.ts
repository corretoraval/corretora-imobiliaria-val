import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PROPERTY_STATUS_OPTIONS } from "@/lib/property-status";
import { getStorageProvider } from "@/lib/storage";
import { z } from "zod";

const statusUpdateSchema = z.object({
  status: z.enum(["DISPONIVEL", "ALUGADO", "VENDIDO", "INDISPONIVEL"]),
});

async function requireAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.role === "admin";
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = statusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  const { id } = await params;
  const { status } = parsed.data;

  try {
    const property = await prisma.imovel.findUnique({
      where: { id },
      select: { id: true, slug: true, purpose: true },
    });

    if (!property) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const options = PROPERTY_STATUS_OPTIONS[property.purpose];
    if (!options.some((option) => option.value === status)) {
      return NextResponse.json(
        { error: "Status indisponível para a finalidade deste imóvel." },
        { status: 400 },
      );
    }

    const updated = await prisma.imovel.update({
      where: { id },
      data: {
        status,
        statusAtualizadoEm: new Date(),
        ...(status !== "DISPONIVEL" ? { isFeatured: false } : {}),
      },
    });

    try {
      revalidatePath("/", "layout");
      revalidatePath("/imoveis");
      revalidatePath(`/imoveis/${property.slug}`);
    } catch (error) {
      console.error("Revalidate after property status update failed:", error);
    }

    return NextResponse.json(updated);
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    console.error("API /api/imoveis/[id] PATCH error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/imoveis/[id]
 * Hard delete: removes the property record AND all associated photo files.
 * Irreversible. Protected by requireAdmin.
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    // 1. Fetch photos before deleting so we can remove files
    const imovel = await prisma.imovel.findUnique({
      where: { id },
      include: { photos: true },
    });

    if (!imovel) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const slug = imovel.slug;

    // 2. Delete physical files (best-effort — do not fail if file missing)
    // Foto.url looks like "/uploads/filename.jpg" — strip the prefix to get the
    // relative path that LocalStorageProvider expects.
    if (imovel.photos.length > 0) {
      const storage = getStorageProvider();
      await Promise.allSettled(
        imovel.photos.map((p) => storage.deleteFile(p.url)),
      );
    }

    // 3. Hard delete record (cascades to Foto via Prisma schema)
    await prisma.imovel.delete({ where: { id } });

    // 4. On-demand revalidation
    try {
      revalidatePath("/imoveis");
      if (slug) revalidatePath(`/imoveis/${slug}`);
      revalidatePath("/");
    } catch (e) {
      console.error("Revalidate after hard delete failed:", e);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    console.error("API /api/imoveis/[id] DELETE error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
