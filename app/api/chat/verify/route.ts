import { NextResponse } from "next/server";
import { HUMAN_AUTH_COOKIE, verifyMathChallenge } from "@/lib/human-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      challengeToken?: string;
      answer?: string | number;
    };

    if (!body.challengeToken) {
      return NextResponse.json(
        { ok: false, error: "缺少验证题目凭证，请刷新重试", expired: true },
        { status: 400 },
      );
    }

    const result = verifyMathChallenge(body.challengeToken, body.answer);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error, expired: Boolean(result.expired) },
        { status: 400 },
      );
    }

    const response = NextResponse.json({
      ok: true,
      humanToken: result.humanToken,
      expiresAt: result.expiresAt,
    });

    const maxAgeSeconds = Math.max(
      60,
      Math.floor((result.expiresAt - Date.now()) / 1000),
    );
    response.cookies.set(HUMAN_AUTH_COOKIE, result.humanToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxAgeSeconds,
    });

    return response;
  } catch {
    return NextResponse.json(
      { ok: false, error: "验证请求格式错误" },
      { status: 400 },
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(HUMAN_AUTH_COOKIE);
  return response;
}
