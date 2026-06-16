import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { QueryModel } from "@/lib/models/Query";

export async function GET() {
  await connectDB();
  const items = await QueryModel.find().sort({ updatedAt: -1 }).limit(50).lean();
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const body = await req.json();
    const doc = await QueryModel.create(body);
    return NextResponse.json({ id: doc._id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
