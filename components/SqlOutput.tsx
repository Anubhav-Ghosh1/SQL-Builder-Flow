"use client";
import { useEffect, useState } from "react";
import { useBuilder } from "@/store/builder";
import { astToSql } from "@/lib/sqlgen";
import { Copy, Sparkles, Zap, Loader2, Save, Database, ChevronDown, ChevronUp } from "lucide-react";

export default function SqlOutput() {
  const { schema, ast, generatedSql, optimizedSql, suggestions, setGeneratedSql, setOptimized, setToast } = useBuilder();
  const [pgUrl, setPgUrl] = useState("");
  const [showPgInput, setShowPgInput] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"sql" | "optimized" | "tips">("sql");

  useEffect(() => {
    setGeneratedSql(astToSql(ast));
  }, [ast, setGeneratedSql]);

  async function optimize() {
    if (!schema) return;
    setOptimizing(true);
    try {
      const r = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ast, tables: schema.tables, pgUrl: pgUrl || undefined }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setOptimized(data.sql || generatedSql, data.suggestions ?? [], data.plan);
      setTab("optimized");
      setToast({ msg: `${data.suggestions?.length ?? 0} suggestions`, kind: "success" });
    } catch (e: any) {
      setToast({ msg: e.message, kind: "error" });
    } finally {
      setOptimizing(false);
    }
  }

  async function saveQuery() {
    setSaving(true);
    try {
      const r = await fetch("/api/queries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Query ${new Date().toISOString().slice(0, 16)}`,
          ast,
          sql: generatedSql,
          optimizedSql,
          suggestions,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setToast({ msg: "Saved to MongoDB", kind: "success" });
    } catch (e: any) {
      setToast({ msg: e.message, kind: "error" });
    } finally {
      setSaving(false);
    }
  }

  function copy(s: string) {
    navigator.clipboard.writeText(s);
    setToast({ msg: "Copied", kind: "info" });
  }

  const tabs: { id: typeof tab; label: string; badge?: number; disabled?: boolean }[] = [
    { id: "sql", label: "SQL" },
    { id: "optimized", label: "Optimized", disabled: !optimizedSql },
    { id: "tips", label: "Suggestions", badge: suggestions.length, disabled: !suggestions.length },
  ];

  return (
    <div className="flex h-full flex-col bg-bg">
      <div className="flex items-center justify-between border-b border-border bg-panel/40 px-3 py-1.5">
        <div className="flex gap-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              disabled={t.disabled}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition ${
                tab === t.id
                  ? "bg-accent/20 text-accent"
                  : "text-gray-400 hover:bg-bg hover:text-gray-200 disabled:opacity-30 disabled:hover:bg-transparent"
              }`}
            >
              {t.label}
              {t.badge != null && t.badge > 0 && (
                <span className="rounded-full bg-yellow-500/20 px-1.5 text-[9px] font-bold text-yellow-300">{t.badge}</span>
              )}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => copy(tab === "optimized" ? optimizedSql : generatedSql)}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-400 hover:bg-bg hover:text-white"
            title="Copy"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
          <button
            onClick={process.env.NEXT_PUBLIC_HAS_MONGODB ? saveQuery : undefined}
            disabled={saving || !process.env.NEXT_PUBLIC_HAS_MONGODB}
            className="flex items-center gap-1 rounded px-2 py-1 text-xs text-gray-400 hover:bg-bg hover:text-white disabled:opacity-50"
            title={process.env.NEXT_PUBLIC_HAS_MONGODB ? "Save" : "Under development"}
          >
            {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
            Save
          </button>
          <button
            onClick={optimize}
            disabled={optimizing || !ast.baseTable}
            className="flex items-center gap-1.5 rounded bg-gradient-to-r from-accent to-accent2 px-3 py-1 text-xs font-semibold text-white shadow-md hover:shadow-lg disabled:opacity-50"
          >
            {optimizing ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
            Optimize
          </button>
        </div>
      </div>

      <div className="scrollbar flex-1 overflow-y-auto p-3">
        {tab === "sql" && (
          <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-emerald-300">
{generatedSql || "-- build your query"}
          </pre>
        )}
        {tab === "optimized" && optimizedSql && (
          <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-fuchsia-300">
{optimizedSql}
          </pre>
        )}
        {tab === "tips" && (
          <ul className="space-y-2">
            {suggestions.map((s, i) => (
              <li key={i} className="flex gap-2 rounded-md border border-yellow-500/20 bg-yellow-500/5 p-2 text-xs text-gray-200">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-yellow-400" />
                <span>{s}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-border bg-panel/40 px-3 py-1.5">
        <button
          onClick={() => setShowPgInput((v) => !v)}
          className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-gray-500 hover:text-gray-300"
        >
          <Database className="h-3 w-3" />
          EXPLAIN connection {showPgInput ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
        {showPgInput && (
          <input
            placeholder="postgres://user:pass@host:5432/db"
            value={pgUrl}
            onChange={(e) => setPgUrl(e.target.value)}
            className="mt-1.5 w-full rounded border border-border bg-bg px-2 py-1 font-mono text-[11px] text-gray-200 outline-none focus:border-accent"
          />
        )}
      </div>
    </div>
  );
}
