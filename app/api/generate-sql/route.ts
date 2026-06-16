import { NextRequest, NextResponse } from "next/server";
import { astToSql } from "@/lib/sqlgen";

export async function POST(req: NextRequest) {
  try {
    const { ast } = await req.json();
    if (!ast) return NextResponse.json({ error: "ast required" }, { status: 400 });
    const sql = astToSql(ast);
    return NextResponse.json({ sql });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
