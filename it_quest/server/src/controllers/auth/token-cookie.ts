
import type { CookieOptions, Response } from "express";

export const REFRESH_COOKIE_NAME = "itquest_refresh";

const refreshCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/auth",
};

export function setRefreshCookie(
  res: Response,
  token: string
): void {
  const refreshTokenDays = Number(
    process.env.REFRESH_TOKEN_DAYS || 7
  );

  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...refreshCookieOptions,
    maxAge: refreshTokenDays * 24 * 60 * 60 * 1000,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions);
}
