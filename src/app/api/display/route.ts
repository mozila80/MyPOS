import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getUserIdByUsername } from "@/lib/queries";
import type { DisplayState } from "@/lib/types";

export const dynamic = "force-dynamic";

type DisplayRow = RowDataPacket & { payload: string };

// Cache singkat per kasir: layar pelanggan polling tiap 500 ms, jadi hasil
// yang sama tidak perlu query database berulang kali. Dihapus saat POST.
const CACHE_TTL_MS = 300;
type CacheEntry = { payload: string | null; expires: number };
const globalForDisplay = globalThis as unknown as {
  __displayCache?: Map<string, CacheEntry>;
};
const displayCache =
  globalForDisplay.__displayCache ??
  (globalForDisplay.__displayCache = new Map<string, CacheEntry>());

export async function GET(request: Request) {
  try {
    const username = new URL(request.url).searchParams
      .get("cashier")
      ?.trim()
      .toLowerCase();
    if (!username) return NextResponse.json({ state: null });

    const now = Date.now();
    const cached = displayCache.get(username);
    let payload: string | null;
    if (cached && cached.expires > now) {
      payload = cached.payload;
    } else {
      const [rows] = await pool.query<DisplayRow[]>(
        `SELECT ds.payload FROM display_state ds
         JOIN users u ON u.id = ds.cashier_id
         WHERE u.username = ? LIMIT 1`,
        [username],
      );
      payload = rows[0]?.payload ?? null;
      displayCache.set(username, { payload, expires: now + CACHE_TTL_MS });
    }

    if (!payload) return NextResponse.json({ state: null });
    return NextResponse.json({
      state: JSON.parse(payload) as DisplayState,
    });
  } catch (err) {
    console.error("GET /api/display failed:", err);
    return NextResponse.json({ state: null });
  }
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Silakan login dulu." },
      { status: 401 },
    );
  }
  try {
    const cashierId = await getUserIdByUsername(session.u);
    if (!cashierId) {
      return NextResponse.json(
        { ok: false, error: "Akun kasir tidak ditemukan." },
        { status: 401 },
      );
    }
    const body = (await request.json()) as DisplayState;
    await pool.execute(
      `INSERT INTO display_state (payload, cashier_id) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
      [JSON.stringify(body), cashierId],
    );
    displayCache.delete(session.u.trim().toLowerCase());
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/display failed:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan tampilan pelanggan." },
      { status: 500 },
    );
  }
}
