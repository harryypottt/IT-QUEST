
import type { Request, Response } from "express";
import { authService } from "../../services/auth/auth.service.js";
import {
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
} from "./token-cookie.js";

export const logout = async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME];

    await authService.logout(token);

    clearRefreshCookie(res);

    return res.status(200).json({
      success: true,
      message: "Successfully logged out.",
    });
  } catch (error) {
    console.error("LOGOUT ERROR:", error);

    clearRefreshCookie(res);

    return res.status(500).json({
      success: false,
      message: "Logout failed.",
    });
  }
};
