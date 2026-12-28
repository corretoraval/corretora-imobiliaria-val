import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_UPLOAD_SIZE_BYTES } from "@/lib/storage/upload-constants";

const mockGetServerSession = vi.fn();
vi.mock("next-auth/next", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

const mockStorageProvider = {
  createSignedUploadUrl: vi.fn(),
  uploadFile: vi.fn(),
  getUrl: vi.fn(),
  deleteFile: vi.fn(),
};

vi.mock("@/lib/storage", () => ({
  getStorageProvider: () => mockStorageProvider,
}));

describe("POST /api/uploads/signed-url", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
  });

  it("retorna 401 quando não há sessão autenticada", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "imovel.png",
        contentType: "image/png",
        size: 1024,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("retorna 401 quando a sessão não possui role admin", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { role: "user" } });
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "imovel.png",
        contentType: "image/png",
        size: 1024,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("gera a signed upload URL do Supabase Storage com sucesso", async () => {
    mockStorageProvider.createSignedUploadUrl.mockResolvedValueOnce({
      url: "https://test.supabase.co/storage/v1/object/public/property-photos/123-imovel.png",
      path: "123-imovel.png",
      uploadUrl:
        "https://test.supabase.co/storage/v1/object/upload/sign/property-photos/123-imovel.png?token=mock-token",
    });

    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "imovel.png",
        contentType: "image/png",
        size: 500_000,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.directUpload).toBe(true);
    expect(json.uploadUrl).toContain("upload/sign");
    expect(json.url).toContain("public/property-photos");
    expect(json.path).toBe("123-imovel.png");
    expect(json.maxSizeBytes).toBe(MAX_UPLOAD_SIZE_BYTES);
    expect(mockStorageProvider.createSignedUploadUrl).toHaveBeenCalledWith(
      "imovel.png",
      "image/png",
    );
  });

  it("aceita image/jpeg e image/webp", async () => {
    const { POST } = await import("./route");

    for (const mime of ["image/jpeg", "image/webp"]) {
      mockStorageProvider.createSignedUploadUrl.mockResolvedValueOnce({
        url: "https://test.supabase.co/storage/v1/object/public/property-photos/123-img",
        path: "123-img",
        uploadUrl:
          "https://test.supabase.co/storage/v1/object/upload/sign/property-photos/123-img?token=t",
      });

      const req = new Request("http://localhost/api/uploads/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: "img",
          contentType: mime,
          size: 1024,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);
    }
  });

  it("retorna 400 se faltar filename ou contentType", async () => {
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: "apenas-nome.jpg", size: 1024 }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.error).toBe("Filename and content type are required");
  });

  it("retorna 400 se contentType não for jpeg, png ou webp", async () => {
    const { POST } = await import("./route");

    for (const badType of [
      "image/svg+xml",
      "image/gif",
      "text/html",
      "application/octet-stream",
    ]) {
      const req = new Request("http://localhost/api/uploads/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: "arquivo",
          contentType: badType,
          size: 1024,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    }
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("retorna 400 quando size está ausente ou inválido", async () => {
    const { POST } = await import("./route");

    for (const badSize of [undefined, 0, -50, "1024"]) {
      const req = new Request("http://localhost/api/uploads/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: "imovel.jpg",
          contentType: "image/jpeg",
          ...(badSize !== undefined ? { size: badSize } : {}),
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    }
  });

  it("retorna 413 quando size excede 10 MB", async () => {
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "imovel-pesado.jpg",
        contentType: "image/jpeg",
        size: MAX_UPLOAD_SIZE_BYTES + 1,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("retorna directUpload: false se o provider não tiver createSignedUploadUrl", async () => {
    const originalMethod = mockStorageProvider.createSignedUploadUrl;
    // @ts-expect-error test override
    mockStorageProvider.createSignedUploadUrl = undefined;

    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads/signed-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "imovel.png",
        contentType: "image/png",
        size: 1024,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.directUpload).toBe(false);

    mockStorageProvider.createSignedUploadUrl = originalMethod;
  });
});
