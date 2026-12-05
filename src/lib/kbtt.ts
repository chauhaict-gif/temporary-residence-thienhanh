import "server-only";

const KBTT_API = "https://api-tbltkbtt.bocongan.gov.vn";

type TokenResponse = {
  code: string;
  message: string;
  data?: {
    AccessToken: string;
    RefreshToken: string;
    TokenType: string;
    Exp: number;
    CsltId?: string;
  };
};

type KbttResponse<T = unknown> = {
  code?: string;
  message?: string;
  data?: T;
};

type Session = NonNullable<TokenResponse["data"]>;

let session: Session | null = null;

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Thiếu cấu hình ${name} trong file .env.`);
  return value;
}

async function parseResponse<T>(response: Response): Promise<KbttResponse<T>> {
  const body = (await response
    .json()
    .catch(() => null)) as KbttResponse<T> | null;
  if (!response.ok) {
    throw new Error(
      body?.message || `KBTT trả về lỗi HTTP ${response.status}.`,
    );
  }
  if (!body) throw new Error("KBTT trả về dữ liệu không hợp lệ.");
  if (body.code && body.code !== "200") {
    throw new Error(body.message || "KBTT không xử lý được yêu cầu.");
  }
  return body;
}

async function oauthRequest(
  path: string,
  init: RequestInit,
  basicAuth: string,
) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Basic ${basicAuth}`);
  return fetch(`${KBTT_API}${path}`, {
    ...init,
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
}

export async function createSession() {
  const body = new URLSearchParams({
    username: requiredEnv("KBTT_USERNAME"),
    password: requiredEnv("KBTT_PASSWORD"),
    "grant-type": "api_cslt",
  });
  const response = await oauthRequest(
    "/authorization-service/oauth/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
    requiredEnv("KBTT_TOKEN_BASIC_AUTH"),
  );
  const result = await parseResponse<Session>(response);
  if (!result.data?.AccessToken || !result.data.RefreshToken) {
    throw new Error("KBTT không trả về token hợp lệ.");
  }
  session = result.data;
  return {
    connected: true,
    expiresAt: session.Exp,
    facilityId: session.CsltId,
  };
}

async function getSession() {
  if (!session) await createSession();
  if (!session) throw new Error("Chưa đăng nhập KBTT.");
  if (session.Exp * 1000 - Date.now() < 60_000) {
    const params = new URLSearchParams({ refresh_token: session.RefreshToken });
    const response = await oauthRequest(
      `/authorization-service/oauth/refresh-token?${params}`,
      { method: "POST" },
      requiredEnv("KBTT_SESSION_BASIC_AUTH"),
    );
    const result = await parseResponse<Session>(response);
    if (!result.data?.AccessToken || !result.data.RefreshToken) {
      throw new Error("KBTT không làm mới được phiên đăng nhập.");
    }
    session = result.data;
  }
  return session;
}

export async function revokeSession() {
  if (!session) return;
  const params = new URLSearchParams({ access_token: session.AccessToken });
  try {
    await oauthRequest(
      `/authorization-service/oauth/revoke?${params}`,
      { method: "DELETE" },
      requiredEnv("KBTT_SESSION_BASIC_AUTH"),
    );
  } finally {
    session = null;
  }
}

export async function getCatalog(path: string) {
  const response = await fetch(`${KBTT_API}${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  return parseResponse(response);
}

export async function submitDeclaration(
  kind: "foreign" | "vietnamese",
  payload: unknown[],
) {
  const activeSession = await getSession();
  const path =
    kind === "foreign"
      ? "/client-service/kbtt/kbtt-3th"
      : "/client-service/kbtt-vn/kbtt-3th";
  const response = await fetch(`${KBTT_API}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${activeSession.AccessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  return parseResponse(response);
}

export function getSessionStatus() {
  if (!session) return { connected: false };
  return {
    connected: true,
    expiresAt: session.Exp,
    facilityId: session.CsltId,
  };
}
