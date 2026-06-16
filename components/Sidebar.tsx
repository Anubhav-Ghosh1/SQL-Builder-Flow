"use client";
import { useMemo, useState } from "react";
import { useBuilder } from "@/store/builder";
import { Database, Key, Link2, Search, Anchor, GitMerge, ChevronRight, X } from "lucide-react";
import DdlImport from "./DdlImport";

export default function Sidebar() {
  const schema = useBuilder((s) => s.schema);
  const ast = useBuilder((s) => s.ast);
  const setAst = useBuilder((s) => s.setAst);
  const setToast = useBuilder((s) => s.setToast);
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const q = filter.trim().toLowerCase();

  function pickBase(tableName: string) {
    setAst((a) => ({ ...a, baseTable: tableName }));
    setToast({ msg: `Base table: ${tableName}`, kind: "success" });
  }

  function addJoin(tableName: string) {
    if (!ast.baseTable) { setToast({ msg: "Pick a base table first", kind: "error" }); return; }
    if (ast.baseTable === tableName) return;
    if (ast.joins.some((j) => j.rightTable === tableName)) {
      setToast({ msg: `${tableName} already joined`, kind: "info" });
      return;
    }
    const lt = schema!.tables.find((t) => t.name === ast.baseTable);
    const rt = schema!.tables.find((t) => t.name === tableName);
    const fk = rt?.columns.find((c) => c.references?.table === ast.baseTable);
    const fkRev = lt?.columns.find((c) => c.references?.table === tableName);
    let leftCol = "id";
    let rightCol = "id";
    if (fk) { leftCol = fk.references!.column; rightCol = fk.name; }
    else if (fkRev) { leftCol = fkRev.name; rightCol = fkRev.references!.column; }
    setAst((a) => ({
      ...a,
      joins: [
        ...a.joins,
        { id: crypto.randomUUID(), type: "INNER", leftTable: a.baseTable!, rightTable: tableName, leftCol, rightCol },
      ],
    }));
    setToast({ msg: `Joined ${tableName}`, kind: "success" });
  }

  function toggle(name: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  const { results, totalMatches } = useMemo(() => {
    if (!schema) return { results: [], totalMatches: 0 };
    if (!q) return { results: schema.tables.map((t) => ({ table: t, colMatches: [] as string[] })), totalMatches: schema.tables.length };
    const out: { table: typeof schema.tables[number]; colMatches: string[] }[] = [];
    let count = 0;
    for (const t of schema.tables) {
      const nameHit = t.name.toLowerCase().includes(q);
      const colMatches = t.columns.filter((c) => c.name.toLowerCase().includes(q)).map((c) => c.name);
      if (nameHit || colMatches.length) {
        out.push({ table: t, colMatches });
        count++;
      }
    }
    return { results: out, totalMatches: count };
  }, [schema, q]);

  function highlight(text: string) {
    if (!q) return text;
    const i = text.toLowerCase().indexOf(q);
    if (i === -1) return text;
    return (
      <>
        {text.slice(0, i)}
        <mark className="rounded bg-yellow-400/30 px-0.5 text-yellow-200">{text.slice(i, i + q.length)}</mark>
        {text.slice(i + q.length)}
      </>
    );
  }

  return (
    <aside className="scrollbar flex h-full w-80 flex-col gap-4 overflow-y-auto border-r border-border bg-panel/40 p-4">
      <DdlImport />

      {schema && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-500">
              Schema · {schema.tables.length} tables
            </h3>
            {q && (
              <span className="text-[10px] text-gray-500">
                {totalMatches} match{totalMatches === 1 ? "" : "es"}
              </span>
            )}
          </div>

          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search tables or columns…"
              className="w-full rounded-md border border-border bg-bg py-1.5 pl-7 pr-7 text-xs text-gray-200 outline-none focus:border-accent"
            />
            {filter && (
              <button
                onClick={() => setFilter("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {q && results.length > 0 && (
            <div className="flex gap-1">
              <button
                onClick={() => setExpanded(new Set(results.map((r) => r.table.name)))}
                className="rounded bg-bg/60 px-2 py-0.5 text-[10px] text-gray-400 hover:text-gray-200"
              >
                Expand all
              </button>
              <button
                onClick={() => setExpanded(new Set())}
                className="rounded bg-bg/60 px-2 py-0.5 text-[10px] text-gray-400 hover:text-gray-200"
              >
                Collapse all
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            {results.length === 0 && (
              <p className="rounded border border-dashed border-border bg-bg/40 px-2 py-4 text-center text-[10px] text-gray-500">
                No matches for "<span className="text-gray-300">{filter}</span>".
              </p>
            )}
            {results.map(({ table: t, colMatches }) => {
              const isBase = ast.baseTable === t.name;
              const isJoined = ast.joins.some((j) => j.rightTable === t.name);
              const isOpen = expanded.has(t.name) || (q && colMatches.length > 0);
              return (
                <div
                  key={t.name}
                  className={`rounded-lg border bg-bg/60 transition ${
                    isBase ? "border-accent shadow-[0_0_0_1px_rgba(99,102,241,0.3)]" : "border-border hover:border-gray-700"
                  }`}
                >
                  <div className="flex items-center px-2 py-1.5">
                    <button
                      onClick={() => toggle(t.name)}
                      className="mr-1 rounded p-0.5 text-gray-500 hover:bg-bg hover:text-gray-200"
                    >
                      <ChevronRight className={`h-3 w-3 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                    </button>
                    <Database className={`mr-1.5 h-3.5 w-3.5 ${isBase ? "text-accent" : "text-gray-500"}`} />
                    <button
                      onClick={() => toggle(t.name)}
                      className="truncate font-mono text-xs text-gray-100 hover:text-white"
                    >
                      {highlight(t.name)}
                    </button>
                    <span className="ml-1.5 text-[9px] text-gray-600">{t.columns.length}</span>
                    {isBase && (
                      <span className="ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
                        base
                      </span>
                    )}
                    {isJoined && (
                      <span className="ml-1.5 rounded-full bg-accent2/30 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-accent2">
                        join
                      </span>
                    )}
                    <div className="ml-auto flex gap-0.5">
                      <button
                        onClick={() => pickBase(t.name)}
                        className="rounded bg-accent/20 px-1.5 py-0.5 text-[9px] font-medium text-accent hover:bg-accent/30"
                        title="Use as base"
                      >
                        <Anchor className="h-2.5 w-2.5" />
                      </button>
                      <button
                        onClick={() => addJoin(t.name)}
                        className="rounded bg-accent2/20 px-1.5 py-0.5 text-[9px] font-medium text-accent2 hover:bg-accent2/30"
                        title="Add JOIN"
                      >
                        <GitMerge className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <ul className="space-y-0.5 border-t border-border/50 px-2 py-1.5 text-xs">
                      {t.columns
                        .filter((c) => !q || c.name.toLowerCase().includes(q) || t.name.toLowerCase().includes(q))
                        .slice(0, q ? 100 : 30)
                        .map((c) => (
                          <li key={c.name} className="flex items-center justify-between gap-1.5 font-mono text-gray-400">
                            <span className="flex items-center gap-1 truncate">
                              {c.isPrimary && <Key className="h-2.5 w-2.5 shrink-0 text-yellow-400" />}
                              {c.references && <Link2 className="h-2.5 w-2.5 shrink-0 text-accent2" />}
                              <span className="truncate text-gray-200">{highlight(c.name)}</span>
                            </span>
                            <span className="shrink-0 text-[10px] text-gray-500">{c.type}</span>
                          </li>
                        ))}
                      {!q && t.columns.length > 30 && (
                        <li className="text-[10px] italic text-gray-600">
                          +{t.columns.length - 30} more — search to find a column
                        </li>
                      )}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
