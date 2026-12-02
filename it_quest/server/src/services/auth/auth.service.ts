import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { createHash, randomUUID } from "crypto";
import { OAuth2Client } from "google-auth-library";
import mysql from "mysql2/promise";

import db from "../../config/db.js";
import { userRepository, User } from "../../repositories/user.repository.js";
import { refreshTokenRepository } from "../../repositories/refreshToken.repository.js";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ALLOWED_PTC_DOMAIN = "paterostechnologicalcollege.edu.ph";
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

if (!JWT_SECRET || !JWT_REFRESH_SECRET) {
  throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be configured.");
}

const ACCESS_TOKEN_EXPIRES_IN = (process.env.ACCESS_TOKEN_EXPIRES_IN ||
  "15m") as SignOptions["expiresIn"];

const REFRESH_TOKEN_DAYS = Number(process.env.REFRESH_TOKEN_DAYS || 7);

if (!Number.isInteger(REFRESH_TOKEN_DAYS) || REFRESH_TOKEN_DAYS <= 0) {
  throw new Error("REFRESH_TOKEN_DAYS must be a positive integer.");
}

const REFRESH_TOKEN_EXPIRES_IN =
  `${REFRESH_TOKEN_DAYS}d` as SignOptions["expiresIn"];

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function getRefreshTokenExpiry(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
}

function generateTokens(user: User) {
  const accessToken = jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET!,
    {
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    },
  );

  const refreshToken = jwt.sign(
    {
      userId: user.id,
      jti: randomUUID(),
    },
    JWT_REFRESH_SECRET!,
    {
      expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    },
  );

  return { accessToken, refreshToken };
}

async function createAndStoreRefreshToken(
  user: User,
): Promise<{ accessToken: string; refreshToken: string }> {
  const tokens = generateTokens(user);

  await refreshTokenRepository.create(
    user.id,
    hashRefreshToken(tokens.refreshToken),
    getRefreshTokenExpiry(),
  );

  return tokens;
}

export interface AuthResponse {
  user: Omit<User, "password_hash">;
  accessToken: string;
  refreshToken: string;
}

export const authService = {
  // 1. GOOGLE OAUTH LOGIN / AUTO-REGISTER (PTC DOMAIN ONLY)
  async loginWithGoogle(idToken: string): Promise<AuthResponse> {
    if (!process.env.GOOGLE_CLIENT_ID) {
      throw new Error("GOOGLE_CLIENT_ID is not configured.");
    }

    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw new Error("Invalid Google token.");
    }

    const email = payload.email.toLowerCase().trim();
    const isVerified = payload.email_verified;
    const hostedDomain = payload.hd;

    // Strict check: dapat verified at @paterostechnologicalcollege.edu.ph lang
    if (
      !isVerified ||
      !email.endsWith(`@${ALLOWED_PTC_DOMAIN}`) ||
      hostedDomain !== ALLOWED_PTC_DOMAIN
    ) {
      throw new Error(
        "Official @paterostechnologicalcollege.edu.ph account lang ang pwedeng gamitin.",
      );
    }

    // Hanapin sa database; kung wala pa, i-save bilang student na may u-xxx format
    // Hanapin sa database; kung wala pa, i-save bilang student na may u-xxx format
    let user = await userRepository.findByEmail(email);

    if (!user) {
      const randomPasswordHash = await bcrypt.hash(randomUUID(), 10);
      const displayName = (payload.name || email.split("@")[0]).trim();
      const initials = displayName.substring(0, 2).toUpperCase();

      // 1. Kunin ang lahat ng may u- prefix para malaman ang sunod na numero
      const [rows] = await db.query<mysql.RowDataPacket[]>(
        'SELECT id FROM users WHERE id LIKE "u-%"',
      );

      let nextNum = 1;
      if (rows.length > 0) {
        const numbers = rows.map((r) => {
          const match = String(r.id).match(/^u-(\d+)$/);
          return match ? parseInt(match[1], 10) : 0;
        });
        nextNum = Math.max(...numbers, 0) + 1;
      }

      const userId = `u-${String(nextNum).padStart(3, "0")}`; // Halimbawa: u-034

      // 2. I-insert na direkta kasama ang generated userId
      await db.query(
        `INSERT INTO users (
          id,
          name,
          email,
          password_hash,
          role,
          status,
          level,
          avatar_initials,
          last_active
        ) VALUES (?, ?, ?, ?, 'student', 'active', 0, ?, CURDATE())`,
        [userId, displayName, email, randomPasswordHash, initials],
      );

      // 3. Kunin ang bagong gawang user record
      user = await userRepository.findByEmail(email);

      if (!user) {
        throw new Error("Failed to create user account.");
      }
    }
    if (user.status === "inactive" || user.status === "banned") {
      throw new Error("Account is inactive or suspended.");
    }

    const { password_hash: _, ...userWithoutPassword } = user;
    const tokens = await createAndStoreRefreshToken(user);

    return {
      user: userWithoutPassword as Omit<User, "password_hash">,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  },

  // 2. TRADITIONAL LOGIN
  async login(email: string, password: string): Promise<AuthResponse> {
    const user = await userRepository.findByEmail(email);

    if (!user || !user.password_hash) {
      throw new Error("Maling email o password.");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      throw new Error("Maling email o password.");
    }

    if (user.status === "inactive" || user.status === "banned") {
      throw new Error("Account is inactive or suspended.");
    }

    const { password_hash: _, ...userWithoutPassword } = user;
    const tokens = await createAndStoreRefreshToken(user);

    return {
      user: userWithoutPassword as Omit<User, "password_hash">,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  },

  // 3. REFRESH ACCESS TOKEN
  async refreshAccessToken(
    refreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    let decoded: { userId: string };

    try {
      const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET!);

      if (typeof payload === "string" || typeof payload.userId !== "string") {
        throw new Error("Invalid token payload.");
      }

      decoded = payload as { userId: string };
    } catch {
      throw new Error("Invalid or expired refresh token.");
    }

    const user = await userRepository.findById(decoded.userId);

    if (!user || user.status === "inactive" || user.status === "banned") {
      throw new Error("User not found or account disabled.");
    }

    const newTokens = generateTokens(user);
    const oldTokenHash = hashRefreshToken(refreshToken);
    const newTokenHash = hashRefreshToken(newTokens.refreshToken);

    const rotated = await refreshTokenRepository.rotate(
      user.id,
      oldTokenHash,
      newTokenHash,
      getRefreshTokenExpiry(),
    );

    if (!rotated) {
      throw new Error("Refresh token has already been used or revoked.");
    }

    return newTokens;
  },

  // 4. LOGOUT USER
  async logout(refreshToken?: string): Promise<boolean> {
    if (!refreshToken) {
      return true;
    }

    const tokenHash = hashRefreshToken(refreshToken);
    return await refreshTokenRepository.revoke(tokenHash);
  },

  // 5. CHANGE PASSWORD
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<boolean> {
    const user = await userRepository.findByIdWithPassword(userId);

    if (!user || !user.password_hash) {
      throw new Error("User not found.");
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password_hash,
    );

    if (!isCurrentPasswordValid) {
      throw new Error("Incorrect current password.");
    }

    if (!newPassword || newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters.");
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    const updated = await userRepository.updatePassword(
      userId,
      newPasswordHash,
    );

    if (updated) {
      await refreshTokenRepository.revokeAllForUser(userId);
    }

    return updated;
  },

  // 6. GET CURRENT USER PROFILE
  async getCurrentUser(userId: string): Promise<Omit<User, "password_hash">> {
    const user = await userRepository.findById(userId);

    if (!user) {
      throw new Error("User not found.");
    }

    const { password_hash: _, ...userWithoutPassword } = user;
    return userWithoutPassword as Omit<User, "password_hash">;
  },
};
