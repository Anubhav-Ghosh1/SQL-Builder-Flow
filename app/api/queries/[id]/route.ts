import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { QueryModel } from "@/lib/models/Query";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const doc = await QueryModel.findById(id).lean();
  if (!doc) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(doc);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  const body = await req.json();
  await QueryModel.findByIdAndUpdate(id, body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await connectDB();
  const { id } = await params;
  await QueryModel.findByIdAndDelete(id);
  return NextResponse.json({ ok: true });
}
