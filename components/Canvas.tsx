"use client";
import { useCallback, useEffect, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeChange,
  applyNodeChanges,
} from "reactflow";
import { useBuilder } from "@/store/builder";
import { Key, Link2, Table2, Search, Crosshair } from "lucide-react";

function TableNode({ data }: { data: { name: string; columns: any[]; isBase: boolean; highlight?: boolean } }) {
  return (
    <div
      className={`w-60 overflow-hidden rounded-xl border bg-panel/95 shadow-xl backdrop-blur transition ${
        data.isBase ? "border-accent" : data.highlight ? "border-yellow-400 shadow-yellow-400/40" : "border-border"
      }`}
    >
      <div className={`flex cursor-grab items-center gap-2 px-3 py-2 ${data.isBase ? "bg-accent/30" : "bg-accent/10"}`}>
        <Table2 className="h-3.5 w-3.5 text-accent" />
        <span className="font-mono text-xs font-semibold text-white">{data.name}</span>
        {data.isBase && (
          <span className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
            base
          </span>
        )}
      </div>
      <ul className="space-y-0.5 px-3 py-2 text-[11px] font-mono">
        {data.columns.map((c: any) => (
          <li key={c.name} className="flex items-center justify-between gap-2 text-gray-300">
            <span className="flex items-center gap-1 truncate">
              {c.isPrimary && <Key className="h-2.5 w-2.5 shrink-0 text-yellow-400" />}
              {c.references && <Link2 className="h-2.5 w-2.5 shrink-0 text-accent2" />}
              <span className="truncate text-gray-100">{c.name}</span>
            </span>
            <span className="shrink-0 text-[10px] text-gray-500">{c.type}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const nodeTypes = { tableNode: TableNode };

function CanvasInner() {
  const schema = useBuilder((s) => s.schema);
  const ast = useBuilder((s) => s.ast);
  const positions = useBuilder((s) => s.positions);
  const setPosition = useBuilder((s) => s.setPosition);
  const { setCenter, getZoom } = useReactFlow();

  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState<string | null>(null);

  useEffect(() => {
    if (!schema || !ast.baseTable) {
      setNodes([]);
      setEdges([]);
      return;
    }
    const used = new Set<string>([ast.baseTable, ...ast.joins.map((j) => j.rightTable)]);
    const seen = new Set<string>();
    const tables = schema.tables.filter((t) => {
      if (!t.name || seen.has(t.name) || !used.has(t.name)) return false;
      seen.add(t.name);
      return true;
    });

    setNodes((prev) => {
      const byId = new Map(prev.map((n) => [n.id, n]));
      return tables.map((t, i) => {
        const existing = byId.get(t.name);
        const pos = existing?.position ?? positions[t.name] ?? { x: 60 + (i % 3) * 300, y: 60 + Math.floor(i / 3) * 280 };
        return {
          id: t.name,
          type: "tableNode",
          position: pos,
          data: { name: t.name, columns: t.columns, isBase: t.name === ast.baseTable, highlight: highlighted === t.name },
          draggable: true,
        };
      });
    });

    setEdges(
      ast.joins.map((j) => ({
        id: j.id,
        source: j.leftTable,
        target: j.rightTable,
        label: j.type,
        animated: true,
        labelBgStyle: { fill: "#111827" },
        labelStyle: { fill: "#a855f7", fontSize: 10, fontWeight: 600 },
        style: { stroke: "#6366f1", strokeWidth: 2 },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1" },
      }))
    );
  }, [schema, ast.baseTable, ast.joins, positions, highlighted]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setNodes((nds) => {
        const next = applyNodeChanges(changes, nds);
        for (const c of changes) {
          if (c.type === "position" && !c.dragging && c.position) setPosition(c.id, c.position);
        }
        return next;
      });
    },
    [setPosition]
  );

  function focusNode(name: string) {
    const n = nodes.find((x) => x.id === name);
    if (!n) return;
    setCenter(n.position.x + 120, n.position.y + 100, { zoom: Math.max(getZoom(), 1), duration: 400 });
    setHighlighted(name);
    setTimeout(() => setHighlighted(null), 1800);
  }

  if (!schema) {
    return <EmptyState title="Import a schema to start" sub="Paste your CREATE TABLE statements in the left panel." />;
  }
  if (!ast.baseTable) {
    return <EmptyState title="Pick a base table" sub="Click the Base button on a table in the sidebar." />;
  }

  const q = query.trim().toLowerCase();
  const matches = q
    ? nodes.filter((n) => n.id.toLowerCase().includes(q)).slice(0, 8)
    : [];

  return (
    <div className="relative h-full w-full">
      <div className="pointer-events-none absolute right-4 top-4 z-10 w-64">
        <div className="pointer-events-auto rounded-lg border border-border bg-panel/90 shadow-xl backdrop-blur">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to table…"
              className="w-full rounded-lg bg-transparent py-1.5 pl-7 pr-2 text-xs text-gray-100 outline-none placeholder:text-gray-500"
              onKeyDown={(e) => {
                if (e.key === "Enter" && matches[0]) {
                  focusNode(matches[0].id);
                  setQuery("");
                }
                if (e.key === "Escape") setQuery("");
              }}
            />
          </div>
          {q && (
            <ul className="max-h-64 overflow-y-auto border-t border-border">
              {matches.length === 0 && (
                <li className="px-3 py-2 text-[11px] text-gray-500">No table matches.</li>
              )}
              {matches.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => { focusNode(n.id); setQuery(""); }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-gray-200 hover:bg-accent/10"
                  >
                    <Crosshair className="h-3 w-3 text-accent" />
                    <span className="font-mono">{n.id}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-1 text-right text-[9px] uppercase tracking-wider text-gray-600">↵ jump · esc clear</p>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
        minZoom={0.2}
        maxZoom={1.5}
        nodesDraggable
        nodesConnectable={false}
        elementsSelectable
      >
        <Background gap={24} color="#1f2937" />
        <Controls className="!bg-panel !border-border !shadow-lg" />
        <MiniMap
          className="!bg-panel/80 !border-border"
          nodeColor={(n) => (n.data?.isBase ? "#6366f1" : n.data?.highlight ? "#facc15" : "#374151")}
          maskColor="rgba(11,15,26,0.7)"
          pannable
          zoomable
        />
      </ReactFlow>
    </div>
  );
}

export default function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}

function EmptyState({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-accent/20 to-accent2/20">
          <Table2 className="h-8 w-8 text-accent" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-gray-200">{title}</h3>
        <p className="mt-1 text-sm text-gray-500">{sub}</p>
      </div>
    </div>
  );
}
