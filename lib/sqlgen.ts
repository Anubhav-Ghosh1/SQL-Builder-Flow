import { format } from "sql-formatter";
import type { QueryAst, WhereGroup, WhereNode } from "@/types/sql";

function quoteIdent(s: string) {
  return /^[a-z_][a-z0-9_]*$/i.test(s) ? s : `"${s.replace(/"/g, '""')}"`;
}

function renderSelect(ast: QueryAst): string {
  if (!ast.select.length) return "*";
  return ast.select
    .map((c) => {
      const qual = `${quoteIdent(c.table)}.${quoteIdent(c.column)}`;
      const inner = c.agg ? `${c.agg}(${c.distinct ? "DISTINCT " : ""}${qual})` : qual;
      return c.alias ? `${inner} AS ${quoteIdent(c.alias)}` : inner;
    })
    .join(", ");
}

function renderValue(v: string): string {
  const t = v.trim();
  if (t === "") return "''";
  if (/^-?\d+(\.\d+)?$/.test(t)) return t;
  if (t.startsWith("(") && t.endsWith(")")) return t;
  if (/^(TRUE|FALSE|NULL|CURRENT_DATE|CURRENT_TIMESTAMP|NOW\(\))$/i.test(t)) return t.toUpperCase();
  return `'${t.replace(/'/g, "''")}'`;
}

function renderNode(n: WhereNode, depth = 0): string {
  if (n.kind === "cond") {
    const lhs = `${quoteIdent(n.table)}.${quoteIdent(n.column)}`;
    if (n.op === "IS NULL" || n.op === "IS NOT NULL") return `${lhs} ${n.op}`;
    if (n.op === "IN" || n.op === "NOT IN") {
      const v = n.value.trim();
      const list = v.startsWith("(") ? v : `(${v.split(",").map((x) => renderValue(x)).join(", ")})`;
      return `${lhs} ${n.op} ${list}`;
    }
    if (n.op === "BETWEEN") {
      const [a, b] = n.value.split(",").map((x) => renderValue(x.trim()));
      return `${lhs} BETWEEN ${a ?? "''"} AND ${b ?? "''"}`;
    }
    return `${lhs} ${n.op} ${renderValue(n.value)}`;
  }
  if (!n.children.length) return "";
  const parts = n.children.map((c) => renderNode(c, depth + 1)).filter(Boolean);
  if (!parts.length) return "";
  const joined = parts.join(` ${n.op} `);
  return depth === 0 ? joined : `(${joined})`;
}

export function renderWhereTree(g: WhereGroup): string {
  return renderNode(g, 0);
}

export function astToSql(ast: QueryAst): string {
  if (!ast.baseTable) return "-- choose a base table to begin";

  const parts: string[] = [];

  if (ast.cte?.length) {
    const ctes = ast.cte.map((c) => `${quoteIdent(c.name)} AS (${astToSql(c.ast)})`).join(", ");
    parts.push(`WITH ${ctes}`);
  }

  parts.push(`SELECT ${ast.distinct ? "DISTINCT " : ""}${renderSelect(ast)}`);
  parts.push(`FROM ${quoteIdent(ast.baseTable)}`);

  for (const j of ast.joins) {
    parts.push(
      `${j.type} JOIN ${quoteIdent(j.rightTable)} ON ${quoteIdent(j.leftTable)}.${quoteIdent(
        j.leftCol
      )} = ${quoteIdent(j.rightTable)}.${quoteIdent(j.rightCol)}`
    );
  }

  const whereStr = renderWhereTree(ast.where);
  if (whereStr) parts.push(`WHERE ${whereStr}`);

  if (ast.groupBy.length)
    parts.push(`GROUP BY ${ast.groupBy.map((g) => `${quoteIdent(g.table)}.${quoteIdent(g.column)}`).join(", ")}`);

  const havingStr = renderWhereTree(ast.having);
  if (havingStr) parts.push(`HAVING ${havingStr}`);

  if (ast.orderBy.length)
    parts.push(
      `ORDER BY ${ast.orderBy
        .map((o) => `${quoteIdent(o.table)}.${quoteIdent(o.column)} ${o.dir}`)
        .join(", ")}`
    );
  if (ast.limit != null) parts.push(`LIMIT ${ast.limit}`);
  if (ast.offset != null) parts.push(`OFFSET ${ast.offset}`);

  const raw = parts.join(" ");
  try {
    return format(raw, { language: "postgresql", keywordCase: "upper" });
  } catch {
    return raw;
  }
}
