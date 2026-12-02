
import { Request, Response } from "express";
import { authService } from "../../services/auth/auth.service.js";
import {
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
} from "./token-cookie.js";

export const refreshToken = async (req: Request, res: Response) => {
  try {
    // Get refresh token from HTTP-only cookie
    const token = req.cookies?.[REFRESH_COOKIE_NAME];

    if (!token) {
      clearRefreshCookie(res);

      return res.status(401).json({
        success: false,
        message: "Refresh session not found. Please log in again.",
      });
    }

    // Generate new access token and refresh token
    const result = await authService.refreshAccessToken(token);

    // Replace old refresh cookie with the new one
    setRefreshCookie(res, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Access token refreshed successfully.",
      accessToken: result.accessToken,
    });
  } catch (error) {
    // Clear invalid or expired refresh cookie
    clearRefreshCookie(res);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token. Please log in again.",
    });
  }
};
