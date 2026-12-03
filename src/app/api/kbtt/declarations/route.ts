import { submitDeclaration } from "@/lib/kbtt";

const requiredByKind = {
  foreign: [
    "hoTen", "quocTich", "soHoChieu", "gioiTinh", "loaiNgayThangNamSinh",
    "ngayThangNamSinhStr", "ngayDenCsltStr", "ngayDiDuKienStr",
  ],
  vietnamese: [
    "hoTen", "gioiTinh", "soDienThoai", "ngayThangNamSinhStr", "noiCuTru",
    "maTT", "maPX", "ngayDenCsltStr", "ngayDiDuKienStr", "lyDoCuTru",
    "loaiGiayTo", "soGiayTo",
  ],
} as const;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const kind = body?.kind as "foreign" | "vietnamese";
    const declaration = body?.declaration;
    if (kind !== "foreign" && kind !== "vietnamese") {
      return Response.json({ error: "Loại khai báo không hợp lệ." }, { status: 400 });
    }
    if (!declaration || typeof declaration !== "object" || Array.isArray(declaration)) {
      return Response.json({ error: "Thông tin khai báo không hợp lệ." }, { status: 400 });
    }
    const missing = requiredByKind[kind].filter((field) => {
      const value = declaration[field];
      return value === undefined || value === null || String(value).trim() === "";
    });
    if (missing.length) {
      return Response.json({ error: `Thiếu thông tin bắt buộc: ${missing.join(", ")}.` }, { status: 400 });
    }
    const result = await submitDeclaration(kind, [declaration]);
    return Response.json({ message: result.message || "Đã gửi khai báo tới KBTT." });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Không gửi được khai báo." },
      { status: 502 },
    );
  }
}
