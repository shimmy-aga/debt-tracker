import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import db from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const config = db.prepare("SELECT * FROM debt_config LIMIT 1").get() as
    | { id: number; total_amount: number; currency: string; start_date: string; payment_schedule: string }
    | undefined;

  const paidRow = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM payments").get() as { total: number };

  const total = config?.total_amount || 0;
  const paid = paidRow.total;
  const remaining = Math.max(0, total - paid);
  const percent = total > 0 ? Math.round((paid / total) * 100) : 0;

  return NextResponse.json({
    total,
    paid,
    remaining,
    percent,
    currency: config?.currency || "USD",
    startDate: config?.start_date || null,
    schedule: config?.payment_schedule ? JSON.parse(config.payment_schedule) : null,
  });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user?.email !== "shamil") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const { total_amount, currency, start_date, payment_schedule } = body;

  const existing = db.prepare("SELECT id FROM debt_config LIMIT 1").get();
  if (existing) {
    db.prepare(
      "UPDATE debt_config SET total_amount = ?, currency = ?, start_date = ?, payment_schedule = ? WHERE id = ?"
    ).run(total_amount, currency || "USD", start_date || null, payment_schedule ? JSON.stringify(payment_schedule) : null, (existing as { id: number }).id);
  } else {
    db.prepare(
      "INSERT INTO debt_config (total_amount, currency, start_date, payment_schedule) VALUES (?, ?, ?, ?)"
    ).run(total_amount, currency || "USD", start_date || null, payment_schedule ? JSON.stringify(payment_schedule) : null);
  }

  return NextResponse.json({ ok: true });
}