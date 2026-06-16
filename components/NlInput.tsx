"use client";
import { useState } from "react";
import { useBuilder } from "@/store/builder";
import { Wand2, Loader2, Sparkles } from "lucide-react";

export default function NlInput() {
  const { schema, setGeneratedSql, setToast } = useBuilder();
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask() {
    if (!schema || !prompt.trim()) return;
    setLoading(true);
    try {
      const r = await fetch("/api/nl-to-sql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, tables: schema.tables }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setGeneratedSql(data.sql);
      setToast({ msg: "SQL generated from prompt", kind: "success" });
    } catch (e: any) {
      setToast({ msg: e.message, kind: "error" });
    } finally {
      setLoading(false);
    }
  }

  if (!schema) return null;

  if (!process.env.NEXT_PUBLIC_HAS_ANTHROPIC) {
    return (
      <div className="border-b border-border bg-gradient-to-r from-bg via-accent/5 to-bg px-4 py-2">
        <div className="flex items-center gap-2 opacity-50">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent2/20">
            <Wand2 className="h-3.5 w-3.5 text-accent2" />
          </div>
          <span className="flex-1 text-sm text-gray-500">Ask in English…</span>
          <span className="rounded-md border border-yellow-500/40 bg-yellow-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-yellow-400">
            Under Development
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="border-b border-border bg-gradient-to-r from-bg via-accent/5 to-bg px-4 py-2">
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-accent2/20">
          <Wand2 className="h-3.5 w-3.5 text-accent2" />
        </div>
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask()}
          placeholder="Ask in English… top 10 users by total order amount last month"
          className="flex-1 bg-transparent text-sm text-gray-100 outline-none placeholder:text-gray-500"
        />
        <kbd className="hidden rounded border border-border bg-bg px-1.5 py-0.5 text-[9px] text-gray-500 sm:inline">↵</kbd>
        <button
          onClick={ask}
          disabled={loading || !prompt.trim()}
          className="flex items-center gap-1.5 rounded-md bg-accent2/20 px-3 py-1 text-xs font-medium text-accent2 hover:bg-accent2/30 disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
          Generate
        </button>
      </div>
    </div>
  );
}
