import { NextRequest, NextResponse } from "next/server";
import { nlToSql } from "@/lib/llm";

export async function POST(req: NextRequest) {
  try {
    const { prompt, tables } = await req.json();
    if (!prompt || !tables) {
      return NextResponse.json({ error: "prompt + tables required" }, { status: 400 });
    }
    const sql = await nlToSql(prompt, tables);
    return NextResponse.json({ sql });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
