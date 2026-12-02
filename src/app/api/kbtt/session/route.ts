import { createSession, getSessionStatus, revokeSession } from "@/lib/kbtt";

export async function GET() {
  return Response.json(getSessionStatus());
}

export async function POST() {
  try {
    return Response.json(await createSession());
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Không kết nối được KBTT." },
      { status: 502 },
    );
  }
}

export async function DELETE() {
  try {
    await revokeSession();
    return Response.json({ connected: false });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Không đăng xuất được KBTT." },
      { status: 502 },
    );
  }
}
