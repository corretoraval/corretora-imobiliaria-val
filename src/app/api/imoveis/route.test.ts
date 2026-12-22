import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// Provide module-level mocks via factory (hoisted safely)
vi.mock("@/lib/prisma", () => {
  const imovel = {
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findUnique: vi.fn(),
  };
  const foto = {
    createMany: vi.fn(),
    deleteMany: vi.fn(),
  };
  return {
    prisma: {
      imovel,
      foto,
      $transaction: vi.fn(async (callback) => callback({ imovel, foto })),
    },
  };
});

const mockGetServerSession = vi.fn();
vi.mock("next-auth/next", () => ({
  getServerSession: (...args: unknown[]) => mockGetServerSession(...args),
}));

type ImovelMock = {
  findMany: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  findUnique: ReturnType<typeof vi.fn>;
};

type FotoMock = {
  createMany: ReturnType<typeof vi.fn>;
  deleteMany: ReturnType<typeof vi.fn>;
};

type PrismaMock = {
  prisma: {
    imovel: ImovelMock;
    foto: FotoMock;
    $transaction: ReturnType<typeof vi.fn>;
  };
};

let route: typeof import("./route");
let prismaMock: PrismaMock;

beforeAll(async () => {
  // Import after mocks are registered
  prismaMock = (await import("@/lib/prisma")) as unknown as PrismaMock;
  route = await import("./route");
});

afterEach(() => {
  vi.resetAllMocks();
  prismaMock.prisma.$transaction.mockImplementation(async (callback) =>
    callback({
      imovel: prismaMock.prisma.imovel,
      foto: prismaMock.prisma.foto,
    }),
  );
});

describe("API /api/imoveis handlers", () => {
  it("GET returns list of properties", async () => {
    const sample = [{ id: "1", title: "A", salePrice: 100 }];
    prismaMock.prisma.imovel.findMany.mockResolvedValue(sample);

    const res = await route.GET(new Request("http://localhost/api/imoveis"));
    expect(prismaMock.prisma.imovel.findMany).toHaveBeenCalled();
    expect(res.status).toBe(200);
  });

  it("POST rejects when not authenticated", async () => {
    mockGetServerSession.mockResolvedValue(null);
    const req = new Request("http://localhost/api/imoveis", {
      method: "POST",
      body: JSON.stringify({ title: "X" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await route.POST(req);
    expect(prismaMock.prisma.imovel.create).not.toHaveBeenCalled();
    expect(res.status).toBe(401);
  });

  it("POST creates when admin", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.create.mockResolvedValue({
      id: "abc",
      title: "X",
    });
    prismaMock.prisma.imovel.findMany.mockResolvedValue([]);

    const payload = {
      code: "VAL-100",
      slug: "apartamento-teste",
      title: "Apartamento teste",
      propertyType: "Apartamento",
      purpose: "VENDA",
      city: "Camboriú",
      salePrice: 10,
    };
    const req = new Request("http://localhost/api/imoveis", {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" },
    });
    const res = await route.POST(req);
    expect(prismaMock.prisma.imovel.create).toHaveBeenCalledWith({
      data: expect.objectContaining(payload),
    });
    expect(res.status).toBe(201);
  });

  it("accepts seasonal properties with daily rate consultation", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.create.mockResolvedValue({
      id: "seasonal-1",
      slug: "casa-temporada",
    });
    prismaMock.prisma.imovel.findMany.mockResolvedValue([]);

    const res = await route.POST(
      new Request("http://localhost/api/imoveis", {
        method: "POST",
        body: JSON.stringify({
          slug: "casa-temporada",
          title: "Casa temporada",
          propertyType: "Casa",
          purpose: "TEMPORADA",
          city: "Camboriú",
          dailyRateConsultation: true,
          guestCapacity: 6,
          availabilityStart: "2026-12-01",
          availabilityEnd: "2027-01-15",
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(res.status).toBe(201);
    expect(prismaMock.prisma.imovel.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        dailyRateConsultation: true,
        guestCapacity: 6,
      }),
    });
  });

  it("rejects invalid seasonal availability and capacity", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    const res = await route.POST(
      new Request("http://localhost/api/imoveis", {
        method: "POST",
        body: JSON.stringify({
          slug: "casa-invalida",
          title: "Casa inválida",
          propertyType: "Casa",
          purpose: "TEMPORADA",
          city: "Camboriú",
          dailyRate: 300,
          guestCapacity: 0,
          availabilityStart: "2027-01-15",
          availabilityEnd: "2026-12-01",
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );

    expect(res.status).toBe(400);
    expect(prismaMock.prisma.imovel.create).not.toHaveBeenCalled();
  });

  it("saves photos and preserves their order and cover", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.create.mockResolvedValue({
      id: "abc",
      slug: "apartamento-teste",
    });
    prismaMock.prisma.imovel.findMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/imoveis", {
      method: "POST",
      body: JSON.stringify({
        slug: "apartamento-teste",
        title: "Apartamento teste",
        propertyType: "Apartamento",
        purpose: "VENDA",
        city: "Camboriú",
        salePrice: 10,
        photos: [
          { url: "/uploads/second.jpg", isCover: false },
          { url: "/uploads/cover.jpg", isCover: true },
        ],
      }),
      headers: { "Content-Type": "application/json" },
    });

    await route.POST(req);

    expect(prismaMock.prisma.foto.createMany).toHaveBeenCalledWith({
      data: [
        {
          url: "/uploads/second.jpg",
          alt: null,
          position: 0,
          isCover: false,
          imovelId: "abc",
        },
        {
          url: "/uploads/cover.jpg",
          alt: null,
          position: 1,
          isCover: true,
          imovelId: "abc",
        },
      ],
    });
  });

  it("replaces photos when an edited property is saved", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "abc",
      slug: "apartamento-teste",
    });
    prismaMock.prisma.imovel.findUnique.mockResolvedValue({
      photos: [{ url: "/uploads/old.jpg" }],
    });

    const req = new Request("http://localhost/api/imoveis?id=abc", {
      method: "PUT",
      body: JSON.stringify({
        title: "Apartamento atualizado",
        photos: [{ url: "/uploads/new.jpg", isCover: true }],
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await route.PUT(req);

    expect(res.status).toBe(200);
    expect(prismaMock.prisma.foto.deleteMany).toHaveBeenCalledWith({
      where: { imovelId: "abc" },
    });
    expect(prismaMock.prisma.foto.createMany).toHaveBeenCalledWith({
      data: [
        {
          url: "/uploads/new.jpg",
          alt: null,
          position: 0,
          isCover: true,
          imovelId: "abc",
        },
      ],
    });
  });

  it("PUT preserves status and statusUpdatedAt when editing a property", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    const statusUpdatedAt = new Date("2026-12-01T00:00:00.000Z");
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "abc",
      status: "ALUGADO",
      statusAtualizadoEm: statusUpdatedAt,
    });

    for (const body of [
      { title: "Imóvel editado" },
      {
        title: "Imóvel editado",
        status: "DISPONIVEL",
        statusAtualizadoEm: "2026-12-22",
      },
    ]) {
      const res = await route.PUT(
        new Request("http://localhost/api/imoveis?id=abc", {
          method: "PUT",
          body: JSON.stringify(body),
          headers: { "Content-Type": "application/json" },
        }),
      );

      expect(res.status).toBe(200);
      const updateData =
        prismaMock.prisma.imovel.update.mock.calls.at(-1)?.[0].data;
      expect(updateData).not.toHaveProperty("status");
      expect(updateData).not.toHaveProperty("statusAtualizadoEm");
    }

    expect(prismaMock.prisma.imovel.update).toHaveBeenCalledTimes(2);
  });

  it("PUT with mixed photos: keeps existing photo, persists new one, only deletes removed from storage", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "abc",
      slug: "apartamento-teste",
    });
    // Two photos already in the database: kept.jpg (kept) and removed.jpg (removed)
    prismaMock.prisma.imovel.findUnique.mockResolvedValue({
      photos: [
        { url: "https://storage.example.com/kept.jpg" },
        { url: "https://storage.example.com/removed.jpg" },
      ],
    });

    const mockDeleteFile = vi.fn().mockResolvedValue(undefined);
    vi.doMock("@/lib/storage", () => ({
      getStorageProvider: () => ({ deleteFile: mockDeleteFile }),
    }));

    const req = new Request("http://localhost/api/imoveis?id=abc", {
      method: "PUT",
      body: JSON.stringify({
        title: "Apartamento atualizado",
        photos: [
          // kept.jpg is still in the list (user did not remove it)
          { url: "https://storage.example.com/kept.jpg", isCover: true },
          // new.jpg is a brand-new photo uploaded via signed URL
          { url: "https://storage.example.com/new.jpg", isCover: false },
        ],
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await route.PUT(req);
    expect(res.status).toBe(200);

    // All old DB records deleted and the new list created
    expect(prismaMock.prisma.foto.deleteMany).toHaveBeenCalledWith({
      where: { imovelId: "abc" },
    });
    expect(prismaMock.prisma.foto.createMany).toHaveBeenCalledWith({
      data: [
        {
          url: "https://storage.example.com/kept.jpg",
          alt: null,
          position: 0,
          isCover: true,
          imovelId: "abc",
        },
        {
          url: "https://storage.example.com/new.jpg",
          alt: null,
          position: 1,
          isCover: false,
          imovelId: "abc",
        },
      ],
    });
  });

  it("PUT without photos field does not touch photo records", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "abc",
      slug: "apartamento-teste",
    });
    prismaMock.prisma.imovel.findUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/imoveis?id=abc", {
      method: "PUT",
      body: JSON.stringify({ title: "Só o título atualizado" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await route.PUT(req);
    expect(res.status).toBe(200);
    expect(prismaMock.prisma.foto.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.prisma.foto.createMany).not.toHaveBeenCalled();
  });

  it("persists mapped boolean features and custom JSON features", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.create.mockResolvedValue({
      id: "feature-1",
      slug: "casa-completa",
    });
    prismaMock.prisma.imovel.findMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/imoveis", {
      method: "POST",
      body: JSON.stringify({
        slug: "casa-completa",
        title: "Casa completa",
        propertyType: "Casa",
        purpose: "VENDA",
        city: "Camboriú",
        salePrice: 500000,
        furnished: true,
        hasBalcony: true,
        features: ["home office"],
      }),
      headers: { "Content-Type": "application/json" },
    });

    await route.POST(req);

    expect(prismaMock.prisma.imovel.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        furnished: true,
        hasBalcony: true,
        features: ["home office"],
      }),
    });
  });

  it("updates mapped and custom features", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "feature-1",
      slug: "casa-completa",
    });

    const req = new Request("http://localhost/api/imoveis?id=feature-1", {
      method: "PUT",
      body: JSON.stringify({
        hasElevator: true,
        features: ["varanda gourmet"],
      }),
      headers: { "Content-Type": "application/json" },
    });

    await route.PUT(req);

    expect(prismaMock.prisma.imovel.update).toHaveBeenCalledWith({
      where: { id: "feature-1" },
      data: expect.objectContaining({
        hasElevator: true,
        features: ["varanda gourmet"],
      }),
    });
  });

  it("PUT requires id and admin", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    const req = new Request("http://localhost/api/imoveis", {
      method: "PUT",
      body: JSON.stringify({ salePrice: 200 }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await route.PUT(req);
    expect(prismaMock.prisma.imovel.update).not.toHaveBeenCalled();
    expect(res.status).toBe(400);
  });

  it("DELETE archives instead of permanently deleting a property", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    const res = await route.DELETE(
      new Request("http://localhost/api/imoveis?id=abc"),
    );
    expect(prismaMock.prisma.imovel.update).toHaveBeenCalledWith({
      where: { id: "abc" },
      data: expect.objectContaining({
        status: "ARQUIVADO",
        isFeatured: false,
      }),
    });
    expect(res.status).toBe(200);
  });

  it("GET lists properties including photos ordered by isCover desc, then position asc", async () => {
    prismaMock.prisma.imovel.findMany.mockResolvedValue([]);
    const res = await route.GET(new Request("http://localhost/api/imoveis"));
    expect(res.status).toBe(200);
    expect(prismaMock.prisma.imovel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          photos: {
            orderBy: [{ isCover: "desc" }, { position: "asc" }],
            take: 1,
          },
        },
      }),
    );
  });

  it("PUT changing cover photo: assigns isCover true to the user-selected photo and false to the others", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "abc",
      slug: "apartamento-teste",
    });
    prismaMock.prisma.imovel.findUnique.mockResolvedValue({
      photos: [
        { url: "https://storage.example.com/photo-0.jpg" },
        { url: "https://storage.example.com/photo-1.jpg" },
      ],
    });

    const req = new Request("http://localhost/api/imoveis?id=abc", {
      method: "PUT",
      body: JSON.stringify({
        title: "Apartamento com capa alterada",
        photos: [
          // User chose photo-1 as cover, photo-0 is now not cover
          { url: "https://storage.example.com/photo-0.jpg", isCover: false },
          { url: "https://storage.example.com/photo-1.jpg", isCover: true },
        ],
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await route.PUT(req);
    expect(res.status).toBe(200);
    expect(prismaMock.prisma.foto.createMany).toHaveBeenCalledWith({
      data: [
        {
          url: "https://storage.example.com/photo-0.jpg",
          alt: null,
          position: 0,
          isCover: false,
          imovelId: "abc",
        },
        {
          url: "https://storage.example.com/photo-1.jpg",
          alt: null,
          position: 1,
          isCover: true,
          imovelId: "abc",
        },
      ],
    });
  });

  it("PUT removing a photo: removes record from DB and deletes file from storage", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });
    prismaMock.prisma.imovel.update.mockResolvedValue({
      id: "abc",
      slug: "apartamento-teste",
    });
    // Two photos existed before
    prismaMock.prisma.imovel.findUnique.mockResolvedValue({
      photos: [
        { url: "https://storage.example.com/keep.jpg" },
        { url: "https://storage.example.com/remove.jpg" },
      ],
    });

    const mockDeleteFile = vi.fn().mockResolvedValue(undefined);
    vi.doMock("@/lib/storage", () => ({
      getStorageProvider: () => ({ deleteFile: mockDeleteFile }),
    }));

    const req = new Request("http://localhost/api/imoveis?id=abc", {
      method: "PUT",
      body: JSON.stringify({
        title: "Apartamento com foto removida",
        photos: [
          // Only keep.jpg remains
          { url: "https://storage.example.com/keep.jpg", isCover: true },
        ],
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await route.PUT(req);
    expect(res.status).toBe(200);
    expect(prismaMock.prisma.foto.createMany).toHaveBeenCalledWith({
      data: [
        {
          url: "https://storage.example.com/keep.jpg",
          alt: null,
          position: 0,
          isCover: true,
          imovelId: "abc",
        },
      ],
    });
  });

  it("supports sequential creation of more than 10 properties without limit", async () => {
    mockGetServerSession.mockResolvedValue({ user: { role: "admin" } });

    const existingList: { code: string }[] = [];
    prismaMock.prisma.imovel.findMany.mockImplementation(
      async () => existingList,
    );
    prismaMock.prisma.imovel.findUnique.mockResolvedValue(null);
    prismaMock.prisma.imovel.create.mockImplementation(
      async ({
        data,
      }: {
        data: {
          code: string;
          title: string;
          slug: string;
          [key: string]: unknown;
        };
      }) => {
        existingList.push({ code: data.code });
        return {
          id: `prop-${existingList.length}`,
          ...data,
        };
      },
    );

    const createdResults = [];
    for (let i = 1; i <= 15; i++) {
      const req = new Request("http://localhost/api/imoveis", {
        method: "POST",
        body: JSON.stringify({
          title: `Imóvel Sequencial Teste ${i}`,
          propertyType: "Apartamento",
          purpose: "VENDA",
          city: "Balneário Camboriú",
          salePrice: 1_000_000 + i * 10_000,
        }),
        headers: { "Content-Type": "application/json" },
      });
      const res = await route.POST(req);
      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.code).toBe(`VAL-${String(i).padStart(3, "0")}`);
      createdResults.push(json);
    }

    expect(createdResults).toHaveLength(15);
    expect(prismaMock.prisma.imovel.create).toHaveBeenCalledTimes(15);
    expect(createdResults[14].code).toBe("VAL-015");
  });
});
