"use client";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis, restrictToParentElement } from "@dnd-kit/modifiers";
import { useBuilder } from "@/store/builder";
import type { AggFn } from "@/types/sql";
import { Plus, Filter, Layers, ArrowUpDown, Hash, ListFilter } from "lucide-react";
import WhereTree from "./WhereTree";
import TableColPicker from "./TableColPicker";
import SortableCard from "./SortableCard";

const AGGS: (AggFn | "")[] = ["", "COUNT", "SUM", "AVG", "MIN", "MAX"];

export default function QueryBuilder() {
  const { schema, ast, setAst } = useBuilder();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!schema || !ast.baseTable) {
    return (
      <div className="flex h-full items-center justify-center border-l border-border bg-panel/40 p-6 text-center">
        <div>
          <ListFilter className="mx-auto h-8 w-8 text-gray-600" />
          <p className="mt-3 text-xs text-gray-500">Pick a base table to start building.</p>
        </div>
      </div>
    );
  }

  const usedTables = [ast.baseTable, ...ast.joins.map((j) => j.rightTable)];
  const tables = schema.tables
    .filter((t) => usedTables.includes(t.name))
    .map((t) => ({ name: t.name, columns: t.columns.map((c) => ({ name: c.name, type: c.type })) }));

  const defaultTable = tables[0]?.name ?? ast.baseTable;
  const defaultCol = tables[0]?.columns[0]?.name ?? "id";

  function onDragEndSelect(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setAst((a) => {
      const oi = a.select.findIndex((x) => x.id === active.id);
      const ni = a.select.findIndex((x) => x.id === over.id);
      return { ...a, select: arrayMove(a.select, oi, ni) };
    });
  }

  function onDragEndGroupBy(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setAst((a) => {
      const oi = a.groupBy.findIndex((x) => x.id === active.id);
      const ni = a.groupBy.findIndex((x) => x.id === over.id);
      return { ...a, groupBy: arrayMove(a.groupBy, oi, ni) };
    });
  }

  function onDragEndOrderBy(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setAst((a) => {
      const oi = a.orderBy.findIndex((x) => x.id === active.id);
      const ni = a.orderBy.findIndex((x) => x.id === over.id);
      return { ...a, orderBy: arrayMove(a.orderBy, oi, ni) };
    });
  }

  return (
    <div className="scrollbar h-full overflow-y-auto border-l border-border bg-panel/40">
      <div className="space-y-3 p-4">
        <h3 className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-500">Query Builder</h3>

        {/* ── SELECT ── */}
        <Section
          icon={Layers}
          title="Select columns"
          count={ast.select.length}
          hint={ast.select.length > 1 ? "drag to reorder" : undefined}
          onAdd={() =>
            setAst((a) => ({
              ...a,
              select: [...a.select, { id: crypto.randomUUID(), table: defaultTable, column: defaultCol, agg: null }],
            }))
          }
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={onDragEndSelect}
          >
            <SortableContext items={ast.select.map((c) => c.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {ast.select.map((c, i) => (
                  <SortableCard
                    key={c.id}
                    id={c.id}
                    onRemove={() => setAst((a) => ({ ...a, select: a.select.filter((_, j) => j !== i) }))}
                  >
                    <div className="space-y-1.5">
                      <Label>Column</Label>
                      <TableColPicker
                        tables={tables}
                        table={c.table}
                        column={c.column}
                        onChange={(table, column) =>
                          setAst((a) => {
                            const next = [...a.select];
                            next[i] = { ...next[i], table, column };
                            return { ...a, select: next };
                          })
                        }
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label>Aggregate</Label>
                        <select
                          className="qb-select w-full"
                          value={c.agg ?? ""}
                          onChange={(e) =>
                            setAst((a) => {
                              const v = e.target.value as AggFn | "";
                              const next = [...a.select];
                              next[i] = { ...next[i], agg: v === "" ? null : (v as AggFn) };
                              return { ...a, select: next };
                            })
                          }
                        >
                          {AGGS.map((g) => (
                            <option key={String(g)} value={g ?? ""}>{g || "None"}</option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Alias</Label>
                        <input
                          placeholder="optional alias"
                          value={c.alias ?? ""}
                          onChange={(e) =>
                            setAst((a) => {
                              const next = [...a.select];
                              next[i] = { ...next[i], alias: e.target.value || undefined };
                              return { ...a, select: next };
                            })
                          }
                          className="qb-input w-full"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-[10px] text-gray-400">
                      <input
                        type="checkbox"
                        checked={!!c.distinct}
                        onChange={(e) =>
                          setAst((a) => {
                            const next = [...a.select];
                            next[i] = { ...next[i], distinct: e.target.checked };
                            return { ...a, select: next };
                          })
                        }
                        className="accent-accent"
                      />
                      DISTINCT on this column
                    </label>
                  </SortableCard>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </Section>

        {/* ── WHERE ── */}
        <SectionRaw icon={Filter} title="Where" badge={ast.where.children.length || undefined}>
          <WhereTree
            group={ast.where}
            tables={tables}
            defaultTable={defaultTable}
            defaultCol={defaultCol}
            onChange={(g) => setAst((a) => ({ ...a, where: g }))}
          />
        </SectionRaw>

        {/* ── GROUP BY ── */}
        <Section
          icon={Hash}
          title="Group by"
          count={ast.groupBy.length}
          hint={ast.groupBy.length > 1 ? "drag to reorder" : undefined}
          onAdd={() =>
            setAst((a) => ({
              ...a,
              groupBy: [...a.groupBy, { id: crypto.randomUUID(), table: defaultTable, column: defaultCol }],
            }))
          }
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={onDragEndGroupBy}
          >
            <SortableContext items={ast.groupBy.map((g) => g.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {ast.groupBy.map((g, i) => (
                  <SortableCard
                    key={g.id}
                    id={g.id}
                    onRemove={() => setAst((a) => ({ ...a, groupBy: a.groupBy.filter((_, j) => j !== i) }))}
                  >
                    <div className="space-y-1.5">
                      <Label>Column</Label>
                      <TableColPicker
                        tables={tables}
                        table={g.table}
                        column={g.column}
                        onChange={(table, column) =>
                          setAst((a) => {
                            const n = [...a.groupBy];
                            n[i] = { ...n[i], table, column };
                            return { ...a, groupBy: n };
                          })
                        }
                      />
                    </div>
                  </SortableCard>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </Section>

        {/* ── HAVING ── */}
        {ast.groupBy.length > 0 && (
          <SectionRaw icon={Filter} title="Having" badge={ast.having.children.length || undefined}>
            <WhereTree
              group={ast.having}
              tables={tables}
              defaultTable={defaultTable}
              defaultCol={defaultCol}
              onChange={(g) => setAst((a) => ({ ...a, having: g }))}
            />
          </SectionRaw>
        )}

        {/* ── ORDER BY ── */}
        <Section
          icon={ArrowUpDown}
          title="Order by"
          count={ast.orderBy.length}
          hint={ast.orderBy.length > 1 ? "drag to reorder" : undefined}
          onAdd={() =>
            setAst((a) => ({
              ...a,
              orderBy: [...a.orderBy, { id: crypto.randomUUID(), table: defaultTable, column: defaultCol, dir: "ASC" }],
            }))
          }
        >
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={onDragEndOrderBy}
          >
            <SortableContext items={ast.orderBy.map((o) => o.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {ast.orderBy.map((o, i) => (
                  <SortableCard
                    key={o.id}
                    id={o.id}
                    onRemove={() => setAst((a) => ({ ...a, orderBy: a.orderBy.filter((_, j) => j !== i) }))}
                  >
                    <div className="space-y-1.5">
                      <Label>Column</Label>
                      <TableColPicker
                        tables={tables}
                        table={o.table}
                        column={o.column}
                        onChange={(table, column) =>
                          setAst((a) => {
                            const n = [...a.orderBy];
                            n[i] = { ...n[i], table, column };
                            return { ...a, orderBy: n };
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Direction</Label>
                      <div className="flex gap-1.5">
                        {(["ASC", "DESC"] as const).map((d) => (
                          <button
                            key={d}
                            onClick={() =>
                              setAst((a) => {
                                const n = [...a.orderBy];
                                n[i] = { ...n[i], dir: d };
                                return { ...a, orderBy: n };
                              })
                            }
                            className={`flex-1 rounded border py-1 text-[11px] font-semibold transition ${
                              o.dir === d
                                ? "border-accent bg-accent/20 text-accent"
                                : "border-border bg-bg/60 text-gray-400 hover:border-gray-600"
                            }`}
                          >
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>
                  </SortableCard>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </Section>

        {/* ── PAGINATION ── */}
        <div className="rounded-lg border border-border bg-bg/40 p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-500">Pagination</p>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Limit</Label>
              <input
                type="number"
                value={ast.limit ?? ""}
                onChange={(e) => setAst((a) => ({ ...a, limit: e.target.value ? +e.target.value : undefined }))}
                className="qb-input w-full"
                placeholder="e.g. 100"
              />
            </div>
            <div className="space-y-1">
              <Label>Offset</Label>
              <input
                type="number"
                value={ast.offset ?? ""}
                onChange={(e) => setAst((a) => ({ ...a, offset: e.target.value ? +e.target.value : undefined }))}
                className="qb-input w-full"
                placeholder="e.g. 0"
              />
            </div>
          </div>
        </div>

        {/* ── OPTIONS ── */}
        <div className="rounded-lg border border-border bg-bg/40 p-3">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gray-500">Options</p>
          <label className="flex items-center gap-2 text-xs text-gray-300">
            <input
              type="checkbox"
              checked={!!ast.distinct}
              onChange={(e) => setAst((a) => ({ ...a, distinct: e.target.checked }))}
              className="accent-accent"
            />
            SELECT DISTINCT
          </label>
        </div>
      </div>
    </div>
  );
}

function Section({
  icon: Icon, title, count, hint, onAdd, children,
}: {
  icon: any; title: string; count?: number; hint?: string; onAdd: () => void; children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-bg/40">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Icon className="h-3.5 w-3.5 text-accent" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-300">{title}</span>
          {count != null && count > 0 && (
            <span className="rounded-full bg-accent/20 px-1.5 py-0.5 text-[9px] font-bold text-accent">{count}</span>
          )}
          {hint && <span className="text-[9px] text-gray-600">· {hint}</span>}
        </div>
        <button
          onClick={onAdd}
          className="flex items-center gap-1 rounded-md bg-accent/20 px-2 py-1 text-[10px] font-medium text-accent hover:bg-accent/30"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>
      <div className="p-2">{children}</div>
    </div>
  );
}

function SectionRaw({
  icon: Icon, title, badge, children,
}: {
  icon: any; title: string; badge?: number; children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-bg/40">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <Icon className="h-3.5 w-3.5 text-accent" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-300">{title}</span>
        {badge != null && badge > 0 && (
          <span className="rounded-full bg-accent/20 px-1.5 py-0.5 text-[9px] font-bold text-accent">{badge}</span>
        )}
      </div>
      <div className="p-2">{children}</div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">{children}</p>;
}
