import Anthropic from "@anthropic-ai/sdk";
import type { SchemaTable } from "@/types/sql";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
  baseURL: process.env.ANTHROPIC_BASE_URL || undefined,
});

const MODEL = process.env.ANTHROPIC_MODEL || "open-large";

function schemaText(tables: SchemaTable[]): string {
  return tables
    .map((t) => {
      const cols = t.columns
        .map((c) => {
          const refs = c.references ? ` REFERENCES ${c.references.table}(${c.references.column})` : "";
          const pk = c.isPrimary ? " PRIMARY KEY" : "";
          return `  ${c.name} ${c.type}${pk}${refs}`;
        })
        .join(",\n");
      return `CREATE TABLE ${t.name} (\n${cols}\n);`;
    })
    .join("\n\n");
}

export async function nlToSql(prompt: string, tables: SchemaTable[]): Promise<string> {
  const sys = [
    "You are a PostgreSQL query generator. Your ONLY job is to output a valid SQL query.",
    "STRICT RULES — violating any rule is a failure:",
    "1. Start your response with the first keyword of the SQL query (SELECT, WITH, INSERT, etc.).",
    "2. Do NOT write any explanation, reasoning, commentary, or prose — before or after the SQL.",
    "3. Do NOT use markdown code fences (no ```).",
    "4. Use only tables and columns that exist in the provided schema.",
    "5. Your entire response must be parseable as SQL.",
  ].join("\n");

  const user = `Schema:\n${schemaText(tables)}\n\nTask: ${prompt}\n\nBegin SQL now:`;

  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: 2000,
    system: sys,
    messages: [{ role: "user", content: user }],
  });

  const raw = resp.content
    .filter((b) => b.type === "text")
    .map((b: any) => b.text)
    .join("\n")
    .trim();

  return extractSql(raw);
}

function extractSql(text: string): string {
  // 1. strip ```sql ... ``` or ``` ... ``` fences
  const fenced = text.match(/```(?:sql)?\s*([\s\S]+?)```/i);
  if (fenced) return fenced[1].trim();

  // 2. find first SQL keyword line — strip any prose before it
  const lines = text.split("\n");
  const sqlStart = /^\s*(SELECT|WITH|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|EXPLAIN|TRUNCATE)\b/i;
  const startIdx = lines.findIndex((l) => sqlStart.test(l));
  if (startIdx !== -1) {
    // take from first SQL line; stop at first blank line after SQL ends if prose follows
    const sqlLines = lines.slice(startIdx);
    // cut off trailing prose: stop when we hit a line that looks like english prose after SQL is done
    const endIdx = sqlLines.findIndex((l, i) => {
      if (i === 0) return false;
      // stop if we hit a line that starts with a capital word followed by space (sentence) after semicolon appeared
      const prevJoined = sqlLines.slice(0, i).join("\n");
      if (!prevJoined.includes(";")) return false;
      return /^[A-Z][a-z]/.test(l.trim()) && !/^\s*(AND|OR|WHERE|FROM|JOIN|GROUP|ORDER|HAVING|LIMIT|OFFSET|INNER|LEFT|RIGHT|FULL|CROSS|ON|AS|SET|VALUES|RETURNING|UNION|INTERSECT|EXCEPT)\b/i.test(l);
    });
    const result = endIdx !== -1 ? sqlLines.slice(0, endIdx) : sqlLines;
    return result.join("\n").trim();
  }

  // 3. fallback: return as-is stripped of fences
  return text.replace(/^```sql\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
}
