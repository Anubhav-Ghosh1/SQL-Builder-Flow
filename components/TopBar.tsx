"use client";
import Link from "next/link";
import { useBuilder } from "@/store/builder";
import { Database, RotateCcw, Sparkles } from "lucide-react";

export default function TopBar() {
  const schema = useBuilder((s) => s.schema);
  const ast = useBuilder((s) => s.ast);
  const resetAst = useBuilder((s) => s.resetAst);

  const tableCount = schema?.tables.length ?? 0;
  const joinCount = ast.joins.length;
  const selectCount = ast.select.length;

  return (
    <header className="flex items-center justify-between border-b border-border bg-panel/60 px-4 py-2 backdrop-blur">
      <div className="flex items-center gap-3">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-br from-accent to-accent2">
            <Sparkles className="h-3.5 w-3.5 text-white" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-white">QueryForge</span>
            <span className="text-[9px] uppercase tracking-wider text-gray-500">PostgreSQL</span>
          </div>
        </Link>

        {schema && (
          <div className="ml-3 flex items-center gap-1.5 rounded-md border border-border bg-bg/60 px-2 py-1">
            <Database className="h-3 w-3 text-accent" />
            <span className="text-xs text-gray-300">{schema.name}</span>
            <span className="rounded-full bg-accent/20 px-1.5 text-[9px] font-bold text-accent">{tableCount}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        {ast.baseTable && (
          <div className="flex gap-3 text-[10px] uppercase tracking-wider text-gray-500">
            <Stat label="Base" value={ast.baseTable} />
            <Stat label="Joins" value={joinCount} />
            <Stat label="Cols" value={selectCount || "*"} />
          </div>
        )}
        {ast.baseTable && (
          <button
            onClick={() => resetAst()}
            className="flex items-center gap-1 rounded-md border border-border bg-bg/60 px-2 py-1 text-xs text-gray-300 hover:bg-bg"
            title="Reset query"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        )}
      </div>
    </header>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-end leading-tight">
      <span className="text-gray-500">{label}</span>
      <span className="font-mono text-[11px] normal-case tracking-normal text-gray-200">{value}</span>
    </div>
  );
}
