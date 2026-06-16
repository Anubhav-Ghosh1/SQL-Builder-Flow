import { create } from "zustand";
import type { DbSchema, NodePos, QueryAst, SchemaTable, WhereGroup, WhereNode } from "@/types/sql";

const emptyGroup = (): WhereGroup => ({
  kind: "group",
  id: crypto.randomUUID(),
  op: "AND",
  children: [],
});

const emptyAst = (): QueryAst => ({
  id: crypto.randomUUID(),
  select: [],
  joins: [],
  where: emptyGroup(),
  groupBy: [],
  having: emptyGroup(),
  orderBy: [],
});

interface BuilderState {
  schema: DbSchema | null;
  ast: QueryAst;
  positions: Record<string, NodePos>;
  generatedSql: string;
  optimizedSql: string;
  suggestions: string[];
  explainPlan: unknown;
  loading: boolean;
  toast: { msg: string; kind: "info" | "error" | "success" } | null;
  setSchema: (s: DbSchema | null) => void;
  setAst: (updater: (a: QueryAst) => QueryAst) => void;
  resetAst: () => void;
  setGeneratedSql: (s: string) => void;
  setOptimized: (sql: string, suggestions: string[], plan: unknown) => void;
  setLoading: (l: boolean) => void;
  setPosition: (id: string, p: NodePos) => void;
  setToast: (t: BuilderState["toast"]) => void;
  addTableToCanvas: (t: SchemaTable) => void;
}

function findAndUpdate(group: WhereGroup, id: string, fn: (g: WhereGroup) => WhereGroup): WhereGroup {
  if (group.id === id) return fn(group);
  return {
    ...group,
    children: group.children.map((c) => (c.kind === "group" ? findAndUpdate(c, id, fn) : c)),
  };
}

function removeNode(group: WhereGroup, id: string): WhereGroup {
  return {
    ...group,
    children: group.children
      .filter((c) => c.id !== id)
      .map((c) => (c.kind === "group" ? removeNode(c, id) : c)),
  };
}

function updateCond(group: WhereGroup, id: string, patch: Partial<Extract<WhereNode, { kind: "cond" }>>): WhereGroup {
  return {
    ...group,
    children: group.children.map((c) => {
      if (c.kind === "cond" && c.id === id) return { ...c, ...patch };
      if (c.kind === "group") return updateCond(c, id, patch);
      return c;
    }),
  };
}

export const whereOps = { findAndUpdate, removeNode, updateCond, emptyGroup };

export const useBuilder = create<BuilderState>((set) => ({
  schema: null,
  ast: emptyAst(),
  positions: {},
  generatedSql: "",
  optimizedSql: "",
  suggestions: [],
  explainPlan: null,
  loading: false,
  toast: null,
  setSchema: (s) => set({ schema: s }),
  setAst: (updater) => set((st) => ({ ast: updater(st.ast) })),
  resetAst: () =>
    set({
      ast: emptyAst(),
      positions: {},
      generatedSql: "",
      optimizedSql: "",
      suggestions: [],
      explainPlan: null,
    }),
  setGeneratedSql: (s) => set({ generatedSql: s }),
  setOptimized: (sql, suggestions, plan) => set({ optimizedSql: sql, suggestions, explainPlan: plan }),
  setLoading: (l) => set({ loading: l }),
  setPosition: (id, p) => set((st) => ({ positions: { ...st.positions, [id]: p } })),
  setToast: (t) => set({ toast: t }),
  addTableToCanvas: (t) =>
    set((st) => {
      if (!st.ast.baseTable) return { ast: { ...st.ast, baseTable: t.name } };
      return st;
    }),
}));
