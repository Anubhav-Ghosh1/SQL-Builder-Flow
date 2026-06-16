import { NextRequest, NextResponse } from "next/server";
import { optimizeWithExplain } from "@/lib/optimizer";
import { astToSql } from "@/lib/sqlgen";

export async function POST(req: NextRequest) {
  try {
    const { ast, tables, pgUrl, sql: rawSql } = await req.json();
    const sql = rawSql || astToSql(ast);
    const result = await optimizeWithExplain(sql, ast, tables ?? [], pgUrl);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
