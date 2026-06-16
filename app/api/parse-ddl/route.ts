import { NextRequest, NextResponse } from "next/server";
import { parseDDL } from "@/lib/parser";
import { connectDB } from "@/lib/db";
import { DbSchemaModel } from "@/lib/models/Schema";

export async function POST(req: NextRequest) {
  try {
    const { ddl, name, persist } = await req.json();
    if (!ddl) return NextResponse.json({ error: "ddl required" }, { status: 400 });

    const tables = parseDDL(ddl);

    if (persist) {
      await connectDB();
      const doc = await DbSchemaModel.create({
        name: name || "Untitled Schema",
        dialect: "postgres",
        tables,
        rawDdl: ddl,
      });
      return NextResponse.json({ tables, id: doc._id });
    }

    return NextResponse.json({ tables });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
