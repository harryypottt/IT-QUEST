import type { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import mysql from 'mysql2/promise';
import db from '../../config/db.js';
import { transporter } from '../../config/mailer.js';

export const register = async (req: Request, res: Response) => {
  try {
    const {
      email,
      password,
      full_name,
      first_name,
      last_name,
      role,
      student_id,
      program,
      year_level,
      section,
      specialization,
    } = req.body;

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const ALLOWED_DOMAIN = 'paterostechnologicalcollege.edu.ph';

    // Domain check
    if (!normalizedEmail.endsWith(`@${ALLOWED_DOMAIN}`)) {
      return res.status(400).json({
        success: false,
        message: `Official @${ALLOWED_DOMAIN} email lang ang pwedeng gamitin.`,
      });
    }

    const nameToUse = String(
      full_name || `${first_name || ''} ${last_name || ''}`
    ).trim();

    if (!nameToUse || !normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Kumpletuhin ang pangalan, email, at password.',
      });
    }

    // Check existing email
    const [existing] = await db.query<mysql.RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'May account na gamit ang email na ito.',
      });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);
    const initials = nameToUse.substring(0, 2).toUpperCase();

    // 1. Calculate Next u-xxx ID
    const [rows] = await db.query<mysql.RowDataPacket[]>(
      'SELECT id FROM users WHERE id LIKE "u-%"'
    );

    let nextNum = 1;
    if (rows.length > 0) {
      const numbers = rows.map((r) => {
        const match = String(r.id).match(/^u-(\d+)$/);
        return match ? parseInt(match[1], 10) : 0;
      });
      nextNum = Math.max(...numbers, 0) + 1;
    }

    const userId = `u-${String(nextNum).padStart(3, '0')}`;

    // 2. Generate 6-digit OTP Code
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // 3. Insert user as UNVERIFIED (is_verified = 0)
    await db.query(
      `INSERT INTO users (
        id,
        name,
        email,
        password_hash,
        role,
        status,
        verification_code,
        is_verified,
        student_id,
        program,
        year_level,
        section,
        specialization,
        level,
        avatar_initials,
        last_active
      ) VALUES (?, ?, ?, ?, 'student', 'pending', ?, 0, ?, ?, ?, ?, ?, 0, ?, CURDATE())`,
      [
        userId,
        nameToUse,
        normalizedEmail,
        hashedPassword,
        otpCode,
        student_id || null,
        program,
        year_level,
        String(section).trim(),
        specialization,
        initials,
      ]
    );

    // 4. Send Verification Email via Nodemailer
    await transporter.sendMail({
      from: '"IT Quest PTC" <no-reply@itquest.edu.ph>',
      to: normalizedEmail,
      subject: 'IT Quest - Email Verification Code',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>Welcome to IT Quest!</h2>
          <p>Ang iyong verification code para sa PTC Account ay:</p>
          <h1 style="color: #00b4d8; letter-spacing: 4px;">${otpCode}</h1>
          <p>Gamitin ang code na ito sa app para ma-verify ang iyong account.</p>
        </div>
      `,
    });

    return res.status(201).json({
      success: true,
      message: 'Registration successful! Pakicheck ang iyong PTC Gmail para sa verification code.',
      email: normalizedEmail,
    });
  } catch (error: unknown) {
    console.error('Register Controller Error:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred during registration.',
    });
  }
};