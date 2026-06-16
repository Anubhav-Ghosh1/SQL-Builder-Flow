import { Client } from "pg";
import { format } from "sql-formatter";
import type { QueryAst, SchemaTable, WhereCondition, WhereNode } from "@/types/sql";

export interface OptimizeResult {
  sql: string;
  suggestions: string[];
  plan: unknown | null;
}

function flattenConditions(node: WhereNode): WhereCondition[] {
  if (node.kind === "cond") return [node];
  return node.children.flatMap(flattenConditions);
}

function staticRewrite(sql: string, ast: QueryAst, tables: SchemaTable[]): { sql: string; tips: string[] } {
  const tips: string[] = [];
  let out = sql;

  if (/SELECT\s+\*/i.test(sql)) tips.push("Replace SELECT * with explicit columns to reduce IO + planner cost.");
  if (!ast.where.children.length && !ast.limit) tips.push("No WHERE or LIMIT — large scans likely. Add filter or LIMIT.");
  if (ast.orderBy.length && !ast.limit) tips.push("ORDER BY without LIMIT sorts entire result. Add LIMIT if possible.");

  for (const j of ast.joins) {
    const rt = tables.find((t) => t.name === j.rightTable);
    const lt = tables.find((t) => t.name === j.leftTable);
    const rCol = rt?.columns.find((c) => c.name === j.rightCol);
    const lCol = lt?.columns.find((c) => c.name === j.leftCol);
    const indexed = (c?: { isPrimary?: boolean; isUnique?: boolean; references?: unknown }) =>
      !!(c?.isPrimary || c?.isUnique || c?.references);
    if (!indexed(rCol) && !indexed(lCol)) {
      tips.push(`Join ${j.leftTable}.${j.leftCol} = ${j.rightTable}.${j.rightCol} on non-indexed cols. Consider index.`);
    }
  }

  for (const w of flattenConditions(ast.where)) {
    const t = tables.find((x) => x.name === w.table);
    const c = t?.columns.find((x) => x.name === w.column);
    if (c && !c.isPrimary && !c.isUnique) {
      tips.push(`WHERE on ${w.table}.${w.column} may benefit from B-tree index.`);
    }
    if (w.op === "LIKE" && w.value.startsWith("%")) {
      tips.push(`LIKE '${w.value}' has leading wildcard — index unusable. Consider trigram (pg_trgm) or full-text.`);
    }
  }

  try {
    out = format(out, { language: "postgresql", keywordCase: "upper" });
  } catch {}

  return { sql: out, tips };
}

export async function optimizeWithExplain(
  sql: string,
  ast: QueryAst,
  tables: SchemaTable[],
  pgUrl?: string
): Promise<OptimizeResult> {
  const base = staticRewrite(sql, ast, tables);
  let plan: unknown = null;
  const tips = [...base.tips];

  const connStr = pgUrl || process.env.TARGET_PG_URL;
  if (connStr) {
    const client = new Client({ connectionString: connStr });
    try {
      await client.connect();
      const r = await client.query(`EXPLAIN (FORMAT JSON, ANALYZE FALSE) ${sql}`);
      plan = r.rows?.[0]?.["QUERY PLAN"] ?? r.rows;
      const planStr = JSON.stringify(plan);
      if (/Seq Scan/.test(planStr)) tips.push("Plan contains Seq Scan — index on filter cols likely helps.");
      if (/Nested Loop/.test(planStr) && /rows=\d{4,}/.test(planStr))
        tips.push("Nested Loop over large rowset — Hash Join may be faster; check planner stats.");
    } catch (e: any) {
      tips.push(`EXPLAIN skipped: ${e.message}`);
    } finally {
      await client.end().catch(() => {});
    }
  } else {
    tips.push("Provide a PG connection string to run EXPLAIN for plan-driven optimization.");
  }

  return { sql: base.sql, suggestions: tips, plan };
}
