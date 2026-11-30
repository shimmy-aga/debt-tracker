import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import db from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = (session.user as { id?: string }).id;
  if (!userId) return NextResponse.json([]);

  const notifications = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? AND read = 0 ORDER BY created_at DESC")
    .all(Number(userId));

  return NextResponse.json(notifications);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { type, message, targetUsername } = body;

  // Find target user (default: shamil)
  const target = db
    .prepare("SELECT id FROM users WHERE username = ?")
    .get(targetUsername || "shamil") as { id: number } | undefined;

  if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

  db.prepare("INSERT INTO notifications (user_id, type, message) VALUES (?, ?, ?)").run(
    target.id,
    type || "nudge",
    message || "Janus nudged you"
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userId = (session.user as { id?: string }).id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  db.prepare("UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0").run(Number(userId));

  return NextResponse.json({ ok: true });
}