import type { Request, Response } from 'express';
import mysql from 'mysql2/promise';
import db from '../../config/db.js';

export const verifyEmail = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message: 'Magbigay ng email at verification code.',
      });
    }

    const [rows] = await db.query<mysql.RowDataPacket[]>(
      'SELECT id, verification_code FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      return res.status(444).json({
        success: false,
        message: 'User account not found.',
      });
    }

    const user = rows[0];

    if (user.verification_code !== String(code).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Maling verification code. Subukang muli.',
      });
    }

    // Activate Account
    await db.query(
      'UPDATE users SET status = "active", is_verified = 1, verification_code = NULL WHERE id = ?',
      [user.id]
    );

    return res.status(200).json({
      success: true,
      message: 'Account successfully verified! Pwede ka nang mag-log in.',
    });
  } catch (error) {
    console.error('Verify Email Error:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred during verification.',
    });
  }
};