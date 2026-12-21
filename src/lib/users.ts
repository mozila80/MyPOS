import type { RowDataPacket } from "mysql2";
import { pool } from "./db";
import { verifyPassword } from "./password";
import type { User, UserRole } from "./types";

export type UserRecord = User & { passwordHash: string };

type UserRow = RowDataPacket & {
  id: number;
  username: string;
  name: string;
  role: string;
  password_hash: string;
  created_at: Date | string;
};

function mapUser(row: UserRow): UserRecord {
  return {
    id: Number(row.id),
    username: row.username,
    name: row.name,
    role: row.role === "admin" ? "admin" : ("kasir" satisfies UserRole),
    passwordHash: row.password_hash,
    createdAt: new Date(row.created_at),
  };
}

export async function getUsers(): Promise<User[]> {
  const [rows] = await pool.query<UserRow[]>(
    `SELECT id, username, name, role, password_hash, created_at
     FROM users ORDER BY role = 'admin' DESC, name ASC, id ASC`,
  );
  return rows.map((row) => {
    const { passwordHash: _passwordHash, ...user } = mapUser(row);
    void _passwordHash;
    return user;
  });
}

export async function getUserByUsername(
  username: string,
): Promise<UserRecord | null> {
  const [rows] = await pool.query<UserRow[]>(
    `SELECT id, username, name, role, password_hash, created_at
     FROM users WHERE username = ? LIMIT 1`,
    [username],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function authenticateUser(
  username: string,
  password: string,
): Promise<Pick<User, "username" | "name" | "role"> | null> {
  try {
    const user = await getUserByUsername(username);
    if (!user) return null;
    if (!verifyPassword(password, user.passwordHash)) return null;
    return { username: user.username, name: user.name, role: user.role };
  } catch (err) {
    console.error("authenticateUser failed:", err);
    return null;
  }
}

export async function countUsers(): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM users",
  );
  return Number(rows[0]?.n ?? 0);
}
