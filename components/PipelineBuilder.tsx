"use client";
import { useState } from "react";
import { useBuilder } from "@/store/builder";
import Combobox from "./Combobox";
import type { CompareOp, JoinType, WhereGroup, WhereNode } from "@/types/sql";
import {
  Table2, GitMerge, Filter, Columns, Hash,
  ArrowUpDown, Sliders, Plus, Trash2, ChevronDown, ChevronUp,
} from "lucide-react";

type AddableStep = "join" | "filter" | "select" | "groupby" | "sort" | "limit";

const OPS: CompareOp[] = ["=", "!=", "<", "<=", ">", ">=", "LIKE", "ILIKE", "IN", "NOT IN", "BETWEEN", "IS NULL", "IS NOT NULL"];
const JOIN_TYPES: JoinType[] = ["INNER", "LEFT", "RIGHT", "FULL", "CROSS"];
const STEP_META: Record<AddableStep, { label: string; icon: any; color: string }> = {
  join:    { label: "Join table",   icon: GitMerge,    color: "text-violet-400 bg-violet-500/10 border-violet-500/30" },
  filter:  { label: "Filter rows",  icon: Filter,      color: "text-amber-400 bg-amber-500/10 border-amber-500/30" },
  select:  { label: "Pick columns", icon: Columns,     color: "text-sky-400 bg-sky-500/10 border-sky-500/30" },
  groupby: { label: "Group by",     icon: Hash,        color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" },
  sort:    { label: "Sort",         icon: ArrowUpDown, color: "text-pink-400 bg-pink-500/10 border-pink-500/30" },
  limit:   { label: "Limit rows",   icon: Sliders,     color: "text-orange-400 bg-orange-500/10 border-orange-500/30" },
};

export default function PipelineBuilder() {
  const { schema, ast, setAst } = useBuilder();
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [openSteps, setOpenSteps] = useState<Set<string>>(new Set(["from"]));

  if (!schema) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div>
          <Table2 className="mx-auto h-10 w-10 text-gray-600" />
          <p className="mt-3 text-sm font-medium text-gray-400">Import a schema first</p>
          <p className="mt-1 text-xs text-gray-600">Paste DDL in the left panel to get started.</p>
        </div>
      </div>
    );
  }

  const usedTables = ast.baseTable ? [ast.baseTable, ...ast.joins.map((j) => j.rightTable)] : [];
  const allTables = schema.tables.map((t) => ({
    name: t.name,
    columns: t.columns.map((c) => ({ name: c.name, type: c.type })),
  }));
  const joinedTables = allTables.filter((t) => usedTables.includes(t.name));
  const allCols = joinedTables.flatMap((t) => t.columns.map((c) => ({ table: t.name, column: c.name, type: c.type })));

  const tableOpts = allTables.map((t) => ({ value: t.name, label: t.name, sub: `${t.columns.length} cols` }));
  const colOpts = (table: string) => {
    const t = allTables.find((x) => x.name === table);
    return (t?.columns ?? []).map((c) => ({ value: c.name, label: c.name, sub: c.type }));
  };
  const allColOpts = allCols.map((c) => ({ value: `${c.table}.${c.column}`, label: c.column, sub: c.table }));

  function toggle(id: string) {
    setOpenSteps((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }
  function isOpen(id: string) { return openSteps.has(id); }

  const canAdd: AddableStep[] = [
    ...(ast.baseTable && schema.tables.length > 1 ? ["join" as AddableStep] : []),
    ...(ast.where.children.length === 0 ? ["filter" as AddableStep] : []),
    ...(ast.select.length === 0 ? ["select" as AddableStep] : []),
    ...(ast.groupBy.length === 0 ? ["groupby" as AddableStep] : []),
    ...(ast.orderBy.length === 0 ? ["sort" as AddableStep] : []),
    ...(ast.limit == null ? ["limit" as AddableStep] : []),
  ];

  function addStep(kind: AddableStep) {
    setAddMenuOpen(false);
    const defTable = ast.baseTable ?? allTables[0]?.name ?? "";
    const defCol = allTables.find((t) => t.name === defTable)?.columns[0]?.name ?? "id";
    if (kind === "join") {
      const next = allTables.find((t) => !usedTables.includes(t.name));
      if (!next) return;
      setAst((a) => ({
        ...a,
        joins: [...a.joins, { id: crypto.randomUUID(), type: "INNER", leftTable: defTable, rightTable: next.name, leftCol: defCol, rightCol: next.columns[0]?.name ?? "id" }],
      }));
      setOpenSteps((s) => new Set([...s, `join-${ast.joins.length}`]));
    } else if (kind === "filter") {
      setAst((a) => ({
        ...a,
        where: { ...a.where, children: [...a.where.children, { kind: "cond", id: crypto.randomUUID(), table: defTable, column: defCol, op: "=", value: "" }] },
      }));
      setOpenSteps((s) => new Set([...s, "filter"]));
    } else if (kind === "select") {
      setAst((a) => ({
        ...a,
        select: [{ id: crypto.randomUUID(), table: defTable, column: defCol, agg: null }],
      }));
      setOpenSteps((s) => new Set([...s, "select"]));
    } else if (kind === "groupby") {
      setAst((a) => ({ ...a, groupBy: [{ id: crypto.randomUUID(), table: defTable, column: defCol }] }));
      setOpenSteps((s) => new Set([...s, "groupby"]));
    } else if (kind === "sort") {
      setAst((a) => ({ ...a, orderBy: [{ id: crypto.randomUUID(), table: defTable, column: defCol, dir: "ASC" }] }));
      setOpenSteps((s) => new Set([...s, "sort"]));
    } else if (kind === "limit") {
      setAst((a) => ({ ...a, limit: 100, offset: 0 }));
      setOpenSteps((s) => new Set([...s, "limit"]));
    }
  }

  const stepNum = (() => { let n = 0; return () => ++n; })();

  return (
    <div className="scrollbar h-full overflow-y-auto p-4">
      <div className="mx-auto max-w-xl space-y-0">

        {/* ── FROM ── */}
        <StepBlock
          n={stepNum()}
          id="from"
          icon={Table2}
          label="FROM"
          color="text-accent bg-accent/10 border-accent/30"
          open={isOpen("from")}
          onToggle={() => toggle("from")}
          summary={ast.baseTable ? <Pill color="accent">{ast.baseTable}</Pill> : <span className="text-gray-500">no table selected</span>}
        >
          <div className="space-y-2">
            <StepLabel>Select base table</StepLabel>
            <Combobox
              value={ast.baseTable ?? ""}
              options={tableOpts}
              onChange={(v) => setAst((a) => ({ ...a, baseTable: v }))}
              placeholder="Pick a table…"
              width="w-full"
              panelWidth="w-72"
            />
            <p className="text-[10px] text-gray-600">This is the primary table your query starts from.</p>
          </div>
        </StepBlock>

        {/* ── JOINs ── */}
        {ast.joins.map((j, i) => (
          <StepBlock
            key={j.id}
            n={stepNum()}
            id={`join-${i}`}
            icon={GitMerge}
            label="JOIN"
            color="text-violet-400 bg-violet-500/10 border-violet-500/30"
            open={isOpen(`join-${i}`)}
            onToggle={() => toggle(`join-${i}`)}
            onDelete={() => setAst((a) => ({ ...a, joins: a.joins.filter((_, k) => k !== i) }))}
            summary={
              <span className="flex flex-wrap items-center gap-1">
                <Pill color="violet">{j.type}</Pill>
                <span className="text-gray-500">join</span>
                <Pill color="violet">{j.rightTable}</Pill>
                <span className="text-gray-500">on</span>
                <span className="font-mono text-[10px] text-gray-300">{j.leftTable}.{j.leftCol} = {j.rightTable}.{j.rightCol}</span>
              </span>
            }
          >
            <div className="space-y-3">
              <div className="space-y-1">
                <StepLabel>Join type</StepLabel>
                <div className="flex flex-wrap gap-1">
                  {JOIN_TYPES.map((t) => (
                    <button key={t} onClick={() => setAst((a) => { const n = [...a.joins]; n[i] = { ...n[i], type: t }; return { ...a, joins: n }; })}
                      className={`rounded-md border px-2.5 py-1 text-[10px] font-bold transition ${j.type === t ? "border-violet-500/50 bg-violet-500/20 text-violet-300" : "border-border text-gray-500 hover:border-gray-600"}`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <StepLabel>Join table</StepLabel>
                <Combobox value={j.rightTable} options={tableOpts} onChange={(v) => setAst((a) => { const n = [...a.joins]; n[i] = { ...n[i], rightTable: v }; return { ...a, joins: n }; })} width="w-full" panelWidth="w-72" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <StepLabel>{j.leftTable} column</StepLabel>
                  <Combobox value={j.leftCol} options={colOpts(j.leftTable)} onChange={(v) => setAst((a) => { const n = [...a.joins]; n[i] = { ...n[i], leftCol: v }; return { ...a, joins: n }; })} width="w-full" panelWidth="w-64" />
                </div>
                <div className="space-y-1">
                  <StepLabel>{j.rightTable} column</StepLabel>
                  <Combobox value={j.rightCol} options={colOpts(j.rightTable)} onChange={(v) => setAst((a) => { const n = [...a.joins]; n[i] = { ...n[i], rightCol: v }; return { ...a, joins: n }; })} width="w-full" panelWidth="w-64" />
                </div>
              </div>
            </div>
          </StepBlock>
        ))}

        {/* ── FILTER ── */}
        {ast.where.children.length > 0 && (
          <StepBlock
            n={stepNum()}
            id="filter"
            icon={Filter}
            label="WHERE"
            color="text-amber-400 bg-amber-500/10 border-amber-500/30"
            open={isOpen("filter")}
            onToggle={() => toggle("filter")}
            onDelete={() => setAst((a) => ({ ...a, where: { ...a.where, children: [] } }))}
            summary={<CondSummary group={ast.where} />}
          >
            <FilterEditor group={ast.where} onChange={(g) => setAst((a) => ({ ...a, where: g }))} allColOpts={allColOpts} colOpts={colOpts} allTables={allTables} />
          </StepBlock>
        )}

        {/* ── SELECT ── */}
        {ast.select.length > 0 && (
          <StepBlock
            n={stepNum()}
            id="select"
            icon={Columns}
            label="SELECT"
            color="text-sky-400 bg-sky-500/10 border-sky-500/30"
            open={isOpen("select")}
            onToggle={() => toggle("select")}
            onDelete={() => setAst((a) => ({ ...a, select: [] }))}
            summary={
              <span className="flex flex-wrap gap-1">
                {ast.select.slice(0, 3).map((c) => <Pill key={c.id} color="sky">{c.agg ? `${c.agg}(${c.column})` : c.column}</Pill>)}
                {ast.select.length > 3 && <span className="text-[10px] text-gray-500">+{ast.select.length - 3} more</span>}
              </span>
            }
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <StepLabel>Columns to return</StepLabel>
                <button onClick={() => setAst((a) => ({ ...a, select: [...a.select, { id: crypto.randomUUID(), table: ast.baseTable!, column: allTables.find(t => t.name === ast.baseTable)?.columns[0]?.name ?? "id", agg: null }] }))}
                  className="flex items-center gap-1 rounded bg-sky-500/20 px-2 py-0.5 text-[10px] text-sky-400 hover:bg-sky-500/30">
                  <Plus className="h-2.5 w-2.5" /> Add column
                </button>
              </div>
              {ast.select.map((c, i) => (
                <div key={c.id} className="flex items-center gap-1.5 rounded-md border border-border bg-bg/60 p-2">
                  <div className="flex min-w-0 flex-1 gap-1">
                    <Combobox value={c.table} options={tableOpts} onChange={(v) => setAst((a) => { const n = [...a.select]; n[i] = { ...n[i], table: v }; return { ...a, select: n }; })} width="w-24" panelWidth="w-56" />
                    <Combobox value={c.column} options={colOpts(c.table)} onChange={(v) => setAst((a) => { const n = [...a.select]; n[i] = { ...n[i], column: v }; return { ...a, select: n }; })} width="w-28 flex-1" panelWidth="w-64" />
                    <select className="qb-select w-20" value={c.agg ?? ""} onChange={(e) => setAst((a) => { const n = [...a.select]; n[i] = { ...n[i], agg: (e.target.value || null) as any }; return { ...a, select: n }; })}>
                      <option value="">None</option>
                      {["COUNT","SUM","AVG","MIN","MAX"].map((g) => <option key={g}>{g}</option>)}
                    </select>
                  </div>
                  <button onClick={() => setAst((a) => ({ ...a, select: a.select.filter((_, j) => j !== i) }))} className="rounded p-0.5 text-gray-600 hover:bg-red-500/20 hover:text-red-400"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          </StepBlock>
        )}

        {/* ── GROUP BY ── */}
        {ast.groupBy.length > 0 && (
          <StepBlock
            n={stepNum()}
            id="groupby"
            icon={Hash}
            label="GROUP BY"
            color="text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
            open={isOpen("groupby")}
            onToggle={() => toggle("groupby")}
            onDelete={() => setAst((a) => ({ ...a, groupBy: [] }))}
            summary={<span className="flex flex-wrap gap-1">{ast.groupBy.map((g) => <Pill key={g.id} color="emerald">{g.column}</Pill>)}</span>}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <StepLabel>Group by columns</StepLabel>
                <button onClick={() => setAst((a) => ({ ...a, groupBy: [...a.groupBy, { id: crypto.randomUUID(), table: ast.baseTable!, column: allTables.find(t => t.name === ast.baseTable)?.columns[0]?.name ?? "id" }] }))}
                  className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-400 hover:bg-emerald-500/30"><Plus className="h-2.5 w-2.5" /> Add</button>
              </div>
              {ast.groupBy.map((g, i) => (
                <div key={g.id} className="flex items-center gap-1.5 rounded-md border border-border bg-bg/60 p-2">
                  <div className="flex min-w-0 flex-1 gap-1">
                    <Combobox value={g.table} options={tableOpts} onChange={(v) => setAst((a) => { const n = [...a.groupBy]; n[i] = { ...n[i], table: v }; return { ...a, groupBy: n }; })} width="w-24" panelWidth="w-56" />
                    <Combobox value={g.column} options={colOpts(g.table)} onChange={(v) => setAst((a) => { const n = [...a.groupBy]; n[i] = { ...n[i], column: v }; return { ...a, groupBy: n }; })} width="w-28 flex-1" panelWidth="w-64" />
                  </div>
                  <button onClick={() => setAst((a) => ({ ...a, groupBy: a.groupBy.filter((_, j) => j !== i) }))} className="rounded p-0.5 text-gray-600 hover:bg-red-500/20 hover:text-red-400"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          </StepBlock>
        )}

        {/* ── ORDER BY ── */}
        {ast.orderBy.length > 0 && (
          <StepBlock
            n={stepNum()}
            id="sort"
            icon={ArrowUpDown}
            label="ORDER BY"
            color="text-pink-400 bg-pink-500/10 border-pink-500/30"
            open={isOpen("sort")}
            onToggle={() => toggle("sort")}
            onDelete={() => setAst((a) => ({ ...a, orderBy: [] }))}
            summary={<span className="flex flex-wrap gap-1">{ast.orderBy.map((o) => <Pill key={o.id} color="pink">{o.column} {o.dir}</Pill>)}</span>}
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <StepLabel>Sort order</StepLabel>
                <button onClick={() => setAst((a) => ({ ...a, orderBy: [...a.orderBy, { id: crypto.randomUUID(), table: ast.baseTable!, column: allTables.find(t => t.name === ast.baseTable)?.columns[0]?.name ?? "id", dir: "ASC" }] }))}
                  className="flex items-center gap-1 rounded bg-pink-500/20 px-2 py-0.5 text-[10px] text-pink-400 hover:bg-pink-500/30"><Plus className="h-2.5 w-2.5" /> Add</button>
              </div>
              {ast.orderBy.map((o, i) => (
                <div key={o.id} className="flex items-center gap-1.5 rounded-md border border-border bg-bg/60 p-2">
                  <div className="flex min-w-0 flex-1 gap-1">
                    <Combobox value={o.table} options={tableOpts} onChange={(v) => setAst((a) => { const n = [...a.orderBy]; n[i] = { ...n[i], table: v }; return { ...a, orderBy: n }; })} width="w-24" panelWidth="w-56" />
                    <Combobox value={o.column} options={colOpts(o.table)} onChange={(v) => setAst((a) => { const n = [...a.orderBy]; n[i] = { ...n[i], column: v }; return { ...a, orderBy: n }; })} width="w-28 flex-1" panelWidth="w-64" />
                    <div className="flex gap-1">
                      {(["ASC","DESC"] as const).map((d) => (
                        <button key={d} onClick={() => setAst((a) => { const n = [...a.orderBy]; n[i] = { ...n[i], dir: d }; return { ...a, orderBy: n }; })}
                          className={`rounded border px-2 py-0.5 text-[10px] font-bold ${o.dir === d ? "border-pink-500/50 bg-pink-500/20 text-pink-300" : "border-border text-gray-500"}`}>{d}</button>
                      ))}
                    </div>
                  </div>
                  <button onClick={() => setAst((a) => ({ ...a, orderBy: a.orderBy.filter((_, j) => j !== i) }))} className="rounded p-0.5 text-gray-600 hover:bg-red-500/20 hover:text-red-400"><Trash2 className="h-3 w-3" /></button>
                </div>
              ))}
            </div>
          </StepBlock>
        )}

        {/* ── LIMIT ── */}
        {ast.limit != null && (
          <StepBlock
            n={stepNum()}
            id="limit"
            icon={Sliders}
            label="LIMIT"
            color="text-orange-400 bg-orange-500/10 border-orange-500/30"
            open={isOpen("limit")}
            onToggle={() => toggle("limit")}
            onDelete={() => setAst((a) => ({ ...a, limit: undefined, offset: undefined }))}
            summary={<span className="text-[11px] text-gray-300">Return <Pill color="orange">{ast.limit}</Pill> rows{ast.offset ? <>, skip <Pill color="orange">{ast.offset}</Pill></> : null}</span>}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <StepLabel>Return at most</StepLabel>
                <input type="number" value={ast.limit} onChange={(e) => setAst((a) => ({ ...a, limit: +e.target.value }))} className="qb-input w-full" />
              </div>
              <div className="space-y-1">
                <StepLabel>Skip (offset)</StepLabel>
                <input type="number" value={ast.offset ?? 0} onChange={(e) => setAst((a) => ({ ...a, offset: +e.target.value || undefined }))} className="qb-input w-full" />
              </div>
            </div>
          </StepBlock>
        )}

        {/* ── ADD STEP ── */}
        {canAdd.length > 0 && (
          <div className="relative flex justify-center pt-3">
            <button
              onClick={() => setAddMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-dashed border-border bg-bg/60 px-4 py-2 text-xs text-gray-400 transition hover:border-accent hover:text-accent"
            >
              <Plus className="h-3.5 w-3.5" />
              Add step to query
              <ChevronDown className={`h-3 w-3 transition ${addMenuOpen ? "rotate-180" : ""}`} />
            </button>
            {addMenuOpen && (
              <div className="absolute top-full z-50 mt-1 w-56 overflow-hidden rounded-xl border border-border bg-panel shadow-2xl">
                {canAdd.map((kind) => {
                  const m = STEP_META[kind];
                  const Icon = m.icon;
                  return (
                    <button
                      key={kind}
                      onClick={() => addStep(kind)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-xs hover:bg-bg/60"
                    >
                      <span className={`flex h-7 w-7 items-center justify-center rounded-lg border ${m.color}`}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-gray-200">{m.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── StepBlock ─── */
function StepBlock({
  n, id, icon: Icon, label, color, open, onToggle, onDelete, summary, children,
}: {
  n: number; id: string; icon: any; label: string; color: string;
  open: boolean; onToggle: () => void; onDelete?: () => void;
  summary: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div className="relative">
      {/* connector line */}
      <div className="absolute left-[22px] top-0 h-full w-px bg-border" style={{ top: 0, zIndex: 0 }} />

      <div className="relative z-10 pb-3">
        {/* header row */}
        <div
          className="flex cursor-pointer items-center gap-3 rounded-xl border border-border bg-panel/80 px-3 py-2.5 hover:bg-panel transition"
          onClick={onToggle}
        >
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${color}`}>
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-bold uppercase tracking-widest text-gray-500">Step {n}</span>
              <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${color}`}>{label}</span>
            </div>
            <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px]">{summary}</div>
          </div>
          <div className="flex items-center gap-1">
            {onDelete && (
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                className="rounded p-1 text-gray-600 hover:bg-red-500/20 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            {open ? <ChevronUp className="h-4 w-4 text-gray-500" /> : <ChevronDown className="h-4 w-4 text-gray-500" />}
          </div>
        </div>

        {/* expanded body */}
        {open && (
          <div className="ml-12 mt-1 rounded-xl border border-border bg-bg/60 p-3">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Filter inline editor ─── */
function FilterEditor({ group, onChange, allColOpts, colOpts, allTables }: {
  group: WhereGroup;
  onChange: (g: WhereGroup) => void;
  allColOpts: { value: string; label: string; sub: string }[];
  colOpts: (table: string) => { value: string; label: string; sub?: string }[];
  allTables: { name: string; columns: { name: string; type?: string }[] }[];
}) {
  function addCond() {
    const firstOpt = allColOpts[0];
    const [table, column] = firstOpt ? firstOpt.value.split(".") : ["", ""];
    onChange({
      ...group,
      children: [...group.children, { kind: "cond", id: crypto.randomUUID(), table, column, op: "=", value: "" }],
    });
  }
  function remove(id: string) { onChange({ ...group, children: group.children.filter((c) => c.id !== id) }); }
  function update(id: string, patch: Partial<Extract<WhereNode, { kind: "cond" }>>) {
    onChange({ ...group, children: group.children.map((c) => c.id === id && c.kind === "cond" ? { ...c, ...patch } : c) });
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <StepLabel>Conditions</StepLabel>
        <div className="flex items-center gap-2">
          {group.children.length > 1 && (
            <button onClick={() => onChange({ ...group, op: group.op === "AND" ? "OR" : "AND" })}
              className={`rounded-md border px-2.5 py-0.5 text-[10px] font-bold ${group.op === "AND" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-300"}`}>
              {group.op}
            </button>
          )}
          <button onClick={addCond} className="flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-400 hover:bg-amber-500/30"><Plus className="h-2.5 w-2.5" /> Add</button>
        </div>
      </div>
      {group.children.map((child, idx) => {
        if (child.kind !== "cond") return null;
        const showVal = !child.op.includes("NULL");
        return (
          <div key={child.id}>
            {idx > 0 && (
              <div className="my-1 flex items-center gap-2">
                <div className="h-px flex-1 bg-border" />
                <span className={`text-[9px] font-bold ${group.op === "AND" ? "text-emerald-500" : "text-amber-500"}`}>{group.op}</span>
                <div className="h-px flex-1 bg-border" />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-bg/80 p-2">
              <Combobox
                value={`${child.table}.${child.column}`}
                options={allColOpts}
                onChange={(v) => { const [t, c] = v.split("."); update(child.id, { table: t, column: c }); }}
                width="w-36 flex-1"
                panelWidth="w-64"
              />
              <select className="qb-select" value={child.op} onChange={(e) => update(child.id, { op: e.target.value as CompareOp })}>
                {OPS.map((o) => <option key={o}>{o}</option>)}
              </select>
              {showVal && (
                <input
                  className="qb-input w-24 flex-1"
                  placeholder={child.op === "IN" ? "a,b,c" : child.op === "BETWEEN" ? "low,high" : "value"}
                  value={child.value}
                  onChange={(e) => update(child.id, { value: e.target.value })}
                />
              )}
              <button onClick={() => remove(child.id)} className="rounded p-0.5 text-gray-600 hover:bg-red-500/20 hover:text-red-400"><Trash2 className="h-3 w-3" /></button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CondSummary({ group }: { group: WhereGroup }) {
  const conds = group.children.filter((c) => c.kind === "cond") as Extract<WhereNode, { kind: "cond" }>[];
  if (!conds.length) return <span className="text-gray-500">no conditions</span>;
  return (
    <span className="flex flex-wrap items-center gap-1 text-[10px]">
      {conds.slice(0, 2).map((c, i) => (
        <span key={c.id} className="flex items-center gap-1">
          {i > 0 && <span className="text-gray-600">{group.op}</span>}
          <span className="font-mono text-gray-300">{c.column} {c.op}{c.value ? ` '${c.value}'` : ""}</span>
        </span>
      ))}
      {conds.length > 2 && <span className="text-gray-500">+{conds.length - 2} more</span>}
    </span>
  );
}

const PILL_COLORS = {
  accent:  "bg-accent/20 text-accent border-accent/30",
  violet:  "bg-violet-500/20 text-violet-300 border-violet-500/30",
  amber:   "bg-amber-500/20 text-amber-300 border-amber-500/30",
  sky:     "bg-sky-500/20 text-sky-300 border-sky-500/30",
  emerald: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  pink:    "bg-pink-500/20 text-pink-300 border-pink-500/30",
  orange:  "bg-orange-500/20 text-orange-300 border-orange-500/30",
};

function Pill({ children, color = "accent" }: { children: React.ReactNode; color?: keyof typeof PILL_COLORS }) {
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${PILL_COLORS[color]}`}>
      {children}
    </span>
  );
}

function StepLabel({ children }: { children: React.ReactNode }) {
  return <p className="text-[9px] font-bold uppercase tracking-wider text-gray-500">{children}</p>;
}
