import { getCatalog } from "@/lib/kbtt";

export async function GET(request: Request) {
  const provinceCode = new URL(request.url).searchParams.get("province");
  if (!provinceCode || !/^[\w-]{1,16}$/.test(provinceCode)) {
    return Response.json({ error: "Mã tỉnh/thành không hợp lệ." }, { status: 400 });
  }
  try {
    return Response.json(
      await getCatalog(`/cms-backend/public/dm-phuong-xa?trucThuocTinh=${encodeURIComponent(provinceCode)}`),
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Không tải được danh sách phường/xã." },
      { status: 502 },
    );
  }
}
