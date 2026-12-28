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

const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

describe("POST /api/uploads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
  });

  it("retorna 401 quando não há sessão autenticada", async () => {
    mockGetServerSession.mockResolvedValueOnce(null);
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "foto.jpg",
        contentType: "image/jpeg",
        size: 1024,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("retorna 401 quando o usuário autenticado não é admin", async () => {
    mockGetServerSession.mockResolvedValueOnce({ user: { role: "user" } });
    const { POST } = await import("./route");

    const file = new File([JPEG_BYTES], "foto.jpg", { type: "image/jpeg" });
    const req = {
      headers: new Headers({ "content-type": "multipart/form-data" }),
      formData: async () => ({
        get: (key: string) => (key === "file" ? file : null),
      }),
    } as unknown as Request;

    const res = await POST(req);
    expect(res.status).toBe(401);
    expect(mockStorageProvider.uploadFile).not.toHaveBeenCalled();
  });

  it("gera URL de upload assinada do Supabase Storage quando recebe JSON válido", async () => {
    mockStorageProvider.createSignedUploadUrl.mockResolvedValueOnce({
      url: "https://test.supabase.co/storage/v1/object/public/property-photos/123-foto.jpg",
      path: "123-foto.jpg",
      uploadUrl:
        "https://test.supabase.co/storage/v1/object/upload/sign/property-photos/123-foto.jpg?token=secret",
    });

    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "foto.jpg",
        contentType: "image/jpeg",
        size: 2048,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.directUpload).toBe(true);
    expect(json.uploadUrl).toContain("upload/sign");
    expect(json.url).toContain("public/property-photos");
    expect(mockStorageProvider.createSignedUploadUrl).toHaveBeenCalledWith(
      "foto.jpg",
      "image/jpeg",
    );
  });

  it("retorna 400 se o JSON não contiver filename ou contentType válidos", async () => {
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ filename: "" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.error).toBe("Filename and content type are required");
  });

  it("retorna 400 no JSON se o contentType não for jpeg, png ou webp", async () => {
    const { POST } = await import("./route");

    for (const badType of ["image/svg+xml", "image/gif", "application/pdf"]) {
      const req = new Request("http://localhost/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: "arquivo.svg",
          contentType: badType,
          size: 1024,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    }
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("retorna 413 no JSON quando o tamanho excede 10 MB", async () => {
    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "enorme.jpg",
        contentType: "image/jpeg",
        size: MAX_UPLOAD_SIZE_BYTES + 1,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(413);
    expect(mockStorageProvider.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("retorna directUpload: false se o provider não suportar URLs assinadas", async () => {
    const originalMethod = mockStorageProvider.createSignedUploadUrl;
    // @ts-expect-error test override
    mockStorageProvider.createSignedUploadUrl = undefined;

    const { POST } = await import("./route");

    const req = new Request("http://localhost/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "foto.jpg",
        contentType: "image/jpeg",
        size: 1024,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.directUpload).toBe(false);

    mockStorageProvider.createSignedUploadUrl = originalMethod;
  });

  it("processa upload multipart válido para JPEG, PNG e WebP", async () => {
    const { POST } = await import("./route");

    const cases = [
      { bytes: JPEG_BYTES, name: "foto.jpg", mime: "image/jpeg" },
      { bytes: PNG_BYTES, name: "capa.png", mime: "image/png" },
      { bytes: WEBP_BYTES, name: "banner.webp", mime: "image/webp" },
    ];

    for (const c of cases) {
      mockStorageProvider.uploadFile.mockResolvedValueOnce({
        url: `/uploads/123-${c.name}`,
        path: `123-${c.name}`,
      });

      const file = new File([c.bytes], c.name, { type: c.mime });
      const req = {
        headers: new Headers({ "content-type": "multipart/form-data" }),
        formData: async () => ({
          get: (key: string) => (key === "file" ? file : null),
        }),
      } as unknown as Request;

      const res = await POST(req);
      expect(res.status).toBe(200);

      const json = await res.json();
      expect(json.ok).toBe(true);
      expect(json.url).toBe(`/uploads/123-${c.name}`);
      expect(mockStorageProvider.uploadFile).toHaveBeenLastCalledWith(
        expect.any(Buffer),
        expect.stringContaining(c.name),
        c.mime,
      );
    }
  });

  it("rejeita multipart com tipo inválido (ex: SVG/HTML/GIF) retornando 400", async () => {
    const { POST } = await import("./route");

    const svgFile = new File(["<svg></svg>"], "malicioso.svg", {
      type: "image/svg+xml",
    });
    const req = {
      headers: new Headers({ "content-type": "multipart/form-data" }),
      formData: async () => ({
        get: (key: string) => (key === "file" ? svgFile : null),
      }),
    } as unknown as Request;

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockStorageProvider.uploadFile).not.toHaveBeenCalled();
  });

  it("rejeita multipart com MIME falsificado (magic bytes não correspondem a imagem)", async () => {
    const { POST } = await import("./route");

    const fakeJpg = new File(["<script>alert(1)</script>"], "falso.jpg", {
      type: "image/jpeg",
    });
    const req = {
      headers: new Headers({ "content-type": "multipart/form-data" }),
      formData: async () => ({
        get: (key: string) => (key === "file" ? fakeJpg : null),
      }),
    } as unknown as Request;

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockStorageProvider.uploadFile).not.toHaveBeenCalled();
  });

  it("rejeita multipart acima do limite de 10 MB retornando 413", async () => {
    const { POST } = await import("./route");

    const oversizedBuffer = new Uint8Array(MAX_UPLOAD_SIZE_BYTES + 1);
    oversizedBuffer.set(JPEG_BYTES, 0);
    const largeFile = new File([oversizedBuffer], "gigante.jpg", {
      type: "image/jpeg",
    });

    const req = {
      headers: new Headers({ "content-type": "multipart/form-data" }),
      formData: async () => ({
        get: (key: string) => (key === "file" ? largeFile : null),
      }),
    } as unknown as Request;

    const res = await POST(req);
    expect(res.status).toBe(413);
    expect(mockStorageProvider.uploadFile).not.toHaveBeenCalled();
  });

  it("retorna 400 se o multipart não contiver arquivo", async () => {
    const { POST } = await import("./route");

    const req = {
      headers: new Headers({ "content-type": "multipart/form-data" }),
      formData: async () => ({
        get: () => null,
      }),
    } as unknown as Request;

    const res = await POST(req);
    expect(res.status).toBe(400);

    const json = await res.json();
    expect(json.error).toBe("Missing file");
  });
});
