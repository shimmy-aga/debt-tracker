import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import db from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const payments = db
    .prepare(
      "SELECT p.*, u.display_name as created_by_name FROM payments p LEFT JOIN users u ON p.created_by = u.id ORDER BY p.date DESC, p.id DESC"
    )
    .all();

  return NextResponse.json(payments);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user?.email !== "shamil") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { amount, date, note } = body;
  if (!amount || !date) {
    return NextResponse.json({ error: "Amount and date required" }, { status: 400 });
  }

  const userId = (session.user as { id?: string }).id;
  const result = db
    .prepare("INSERT INTO payments (amount, date, note, created_by) VALUES (?, ?, ?, ?)")
    .run(amount, date, note || null, userId ? Number(userId) : null);

  const payment = db.prepare("SELECT * FROM payments WHERE id = ?").get(result.lastInsertRowid);
  return NextResponse.json(payment, { status: 201 });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user?.email !== "shamil") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { id, amount, date, note } = body;
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  db.prepare("UPDATE payments SET amount = ?, date = ?, note = ? WHERE id = ?").run(
    amount,
    date,
    note || null,
    id
  );

  const payment = db.prepare("SELECT * FROM payments WHERE id = ?").get(id);
  return NextResponse.json(payment);
}

export async function DELETE(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user?.email !== "shamil") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

  db.prepare("DELETE FROM payments WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}