import { getCatalog } from "@/lib/kbtt";

const catalogPaths = {
  nationalities: "/cms-backend/public/dm-qt/3th/get-all",
  provinces: "/cms-backend/public/dm-tinh-tp/get-all",
  reasons: "/cms-backend/public/ly-do-cu-tru/get-all",
  documents: "/cms-backend/public/loai-giay-to/get-all",
  residences: "/cms-backend/public/noi-cu-tru/get-all",
} as const;

export async function GET() {
  try {
    const entries = await Promise.all(
      Object.entries(catalogPaths).map(async ([key, path]) => [key, await getCatalog(path)] as const),
    );
    return Response.json(Object.fromEntries(entries));
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Không tải được danh mục KBTT." },
      { status: 502 },
    );
  }
}
