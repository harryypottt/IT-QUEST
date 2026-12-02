import { Request, Response } from 'express';
import { authService } from '../../services/auth/auth.service.js';
import { setRefreshCookie } from './token-cookie.js';

export const googleLogin = async (req: Request, res: Response) => {
  try {
    const { credential } = req.body || {};

    if (!credential) {
      return res.status(400).json({
        success: false,
        message: 'Google credential token is required.',
      });
    }

    const result = await authService.loginWithGoogle(credential);
    setRefreshCookie(res, result.refreshToken);

    return res.json({
      success: true,
      message: 'PTC Google login successful!',
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (error: any) {
    return res.status(403).json({
      success: false,
      message: error.message || 'PTC Google authentication failed.',
    });
  }
};