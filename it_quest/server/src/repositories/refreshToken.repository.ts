
import pool from "../config/db.js";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import type { PoolConnection } from "mysql2/promise";

interface RefreshTokenRow extends RowDataPacket {
  id: number;
}

export const refreshTokenRepository = {
  async create(
    userId: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<void> {
    await pool.execute<ResultSetHeader>(
      `INSERT INTO refresh_tokens
       (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`,
      [userId, tokenHash, expiresAt]
    );
  },

  async rotate(
    userId: string,
    oldTokenHash: string,
    newTokenHash: string,
    newExpiresAt: Date
  ): Promise<boolean> {
    const connection: PoolConnection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [rows] = await connection.execute<RefreshTokenRow[]>(
        `SELECT id
         FROM refresh_tokens
         WHERE user_id = ?
           AND token_hash = ?
           AND revoked_at IS NULL
           AND expires_at > NOW()
         LIMIT 1
         FOR UPDATE`,
        [userId, oldTokenHash]
      );

      if (rows.length === 0) {
        await connection.rollback();
        return false;
      }

      const tokenId = rows[0].id;

      const [updateResult] = await connection.execute<ResultSetHeader>(
        `UPDATE refresh_tokens
         SET revoked_at = NOW()
         WHERE id = ?
           AND revoked_at IS NULL`,
        [tokenId]
      );

      if (updateResult.affectedRows !== 1) {
        await connection.rollback();
        return false;
      }

      await connection.execute<ResultSetHeader>(
        `INSERT INTO refresh_tokens
         (user_id, token_hash, expires_at)
         VALUES (?, ?, ?)`,
        [userId, newTokenHash, newExpiresAt]
      );

      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  async revoke(tokenHash: string): Promise<boolean> {
    const [result] = await pool.execute<ResultSetHeader>(
      `UPDATE refresh_tokens
       SET revoked_at = NOW()
       WHERE token_hash = ?
         AND revoked_at IS NULL`,
      [tokenHash]
    );

    return result.affectedRows > 0;
  },

  async revokeAllForUser(userId: string): Promise<void> {
    await pool.execute<ResultSetHeader>(
      `UPDATE refresh_tokens
       SET revoked_at = NOW()
       WHERE user_id = ?
         AND revoked_at IS NULL`,
      [userId]
    );
  },
};
