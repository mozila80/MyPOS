import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { getSession } from "@/lib/auth";
import { pool } from "@/lib/db";
import type { DisplayState } from "@/lib/types";

export const dynamic = "force-dynamic";

type DisplayRow = RowDataPacket & { payload: string };

export async function GET() {
  try {
    const [rows] = await pool.query<DisplayRow[]>(
      "SELECT payload FROM display_state WHERE id = 1",
    );
    const row = rows[0];
    if (!row) return NextResponse.json({ state: null });
    return NextResponse.json({
      state: JSON.parse(row.payload) as DisplayState,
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
    const body = (await request.json()) as DisplayState;
    await pool.execute(
      `INSERT INTO display_state (id, payload) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE payload = VALUES(payload)`,
      [JSON.stringify(body)],
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/display failed:", err);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan tampilan pelanggan." },
      { status: 500 },
    );
  }
}
