"use client";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis, restrictToParentElement } from "@dnd-kit/modifiers";
import { CSS } from "@dnd-kit/utilities";
import type { CompareOp, WhereGroup, WhereNode } from "@/types/sql";
import { Plus, X, FolderTree, Trash2, GripVertical } from "lucide-react";
import TableColPicker from "./TableColPicker";

const OPS: CompareOp[] = ["=", "!=", "<", "<=", ">", ">=", "LIKE", "ILIKE", "IN", "NOT IN", "BETWEEN", "IS NULL", "IS NOT NULL"];

interface TableLite { name: string; columns: { name: string; type?: string }[]; }

interface Props {
  group: WhereGroup;
  tables: TableLite[];
  defaultTable: string;
  defaultCol: string;
  onChange: (next: WhereGroup) => void;
  depth?: number;
}

export default function WhereTree({ group, tables, defaultTable, defaultCol, onChange, depth = 0 }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function addCond() {
    onChange({
      ...group,
      children: [
        ...group.children,
        { kind: "cond", id: crypto.randomUUID(), table: defaultTable, column: defaultCol, op: "=", value: "" },
      ],
    });
  }

  function addGroup() {
    onChange({
      ...group,
      children: [...group.children, { kind: "group", id: crypto.randomUUID(), op: "AND", children: [] }],
    });
  }

  function removeChild(id: string) {
    onChange({ ...group, children: group.children.filter((c) => c.id !== id) });
  }

  function updateChild(id: string, next: WhereNode) {
    onChange({ ...group, children: group.children.map((c) => (c.id === id ? next : c)) });
  }

  function toggleOp() {
    onChange({ ...group, op: group.op === "AND" ? "OR" : "AND" });
  }

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oi = group.children.findIndex((c) => c.id === active.id);
    const ni = group.children.findIndex((c) => c.id === over.id);
    onChange({ ...group, children: arrayMove(group.children, oi, ni) });
  }

  return (
    <div className={depth > 0 ? "rounded-lg border border-dashed border-border bg-bg/30 p-2" : ""}>
      <div className="mb-2 flex items-center gap-2">
        {group.children.length > 1 && (
          <button
            onClick={toggleOp}
            className={`rounded-md border px-3 py-0.5 text-[10px] font-bold tracking-wider transition ${
              group.op === "AND"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                : "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
            }`}
          >
            {group.op}
          </button>
        )}
        {group.children.length > 1 && (
          <span className="text-[9px] text-gray-600">· drag to reorder</span>
        )}
        <div className="ml-auto flex gap-1">
          <button
            onClick={addCond}
            className="flex items-center gap-1 rounded-md bg-accent/20 px-2 py-1 text-[10px] font-medium text-accent hover:bg-accent/30"
          >
            <Plus className="h-3 w-3" /> Condition
          </button>
          <button
            onClick={addGroup}
            className="flex items-center gap-1 rounded-md bg-accent2/20 px-2 py-1 text-[10px] font-medium text-accent2 hover:bg-accent2/30"
            title="Add nested ( ) group"
          >
            <FolderTree className="h-3 w-3" /> Group
          </button>
        </div>
      </div>

      {group.children.length === 0 && (
        <p className="rounded-lg border border-dashed border-border bg-bg/40 px-3 py-3 text-center text-[10px] text-gray-500">
          No conditions — click <strong className="text-accent">Condition</strong> or <strong className="text-accent2">Group</strong>
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={group.children.map((c) => c.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {group.children.map((child, idx) => (
              <div key={child.id}>
                {idx > 0 && group.children.length > 1 && (
                  <div className="my-1 flex items-center gap-2">
                    <div className="h-px flex-1 bg-border" />
                    <span className={`rounded px-2 py-0.5 text-[9px] font-bold ${
                      group.op === "AND" ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"
                    }`}>{group.op}</span>
                    <div className="h-px flex-1 bg-border" />
                  </div>
                )}
                {child.kind === "cond" ? (
                  <SortableCondCard
                    cond={child}
                    tables={tables}
                    onChange={(c) => updateChild(child.id, c)}
                    onRemove={() => removeChild(child.id)}
                  />
                ) : (
                  <div className="relative">
                    <WhereTree
                      group={child}
                      tables={tables}
                      defaultTable={defaultTable}
                      defaultCol={defaultCol}
                      onChange={(g) => updateChild(child.id, g)}
                      depth={depth + 1}
                    />
                    <button
                      onClick={() => removeChild(child.id)}
                      className="absolute right-2 top-2 rounded p-0.5 text-gray-600 hover:bg-red-500/20 hover:text-red-400"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableCondCard({
  cond, tables, onChange, onRemove,
}: {
  cond: Extract<WhereNode, { kind: "cond" }>;
  tables: TableLite[];
  onChange: (c: WhereNode) => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: cond.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  const showValue = !cond.op.includes("NULL");
  const placeholder =
    cond.op === "IN" || cond.op === "NOT IN" ? "a, b, c" :
    cond.op === "BETWEEN" ? "low, high" : "value";

  return (
    <div ref={setNodeRef} style={style} className="group relative space-y-2 rounded-lg border border-border bg-panel/60 p-3">
      <button
        {...attributes}
        {...listeners}
        className="absolute left-1.5 top-3 cursor-grab touch-none rounded p-0.5 text-gray-600 opacity-0 transition group-hover:opacity-100 active:cursor-grabbing"
        tabIndex={-1}
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button
        onClick={onRemove}
        className="absolute right-2 top-2 rounded p-0.5 text-gray-600 opacity-0 transition group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      <div className="pl-4 space-y-2">
        <div className="space-y-1">
          <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">Column</p>
          <TableColPicker
            tables={tables}
            table={cond.table}
            column={cond.column}
            onChange={(t, c) => onChange({ ...cond, table: t, column: c })}
          />
        </div>

        <div className={`grid gap-2 ${showValue ? "grid-cols-2" : "grid-cols-1"}`}>
          <div className="space-y-1">
            <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">Operator</p>
            <select
              className="qb-select w-full"
              value={cond.op}
              onChange={(e) => onChange({ ...cond, op: e.target.value as CompareOp })}
            >
              {OPS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          {showValue && (
            <div className="space-y-1">
              <p className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">Value</p>
              <input
                placeholder={placeholder}
                value={cond.value}
                onChange={(e) => onChange({ ...cond, value: e.target.value })}
                className="qb-input w-full"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
