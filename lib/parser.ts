import type { SchemaTable } from "@/types/sql";

type Column = SchemaTable["columns"][number];

const COMPOUND_TYPES = [
  "character varying",
  "bit varying",
  "double precision",
  "timestamp without time zone",
  "timestamp with time zone",
  "time without time zone",
  "time with time zone",
];

function stripComments(sql: string): string {
  return sql.replace(/--[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

function splitTopLevel(body: string, sep = ","): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  let inStr: string | null = null;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (inStr) {
      cur += ch;
      if (ch === inStr && body[i - 1] !== "\\") inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      inStr = ch;
      cur += ch;
      continue;
    }
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    if (ch === sep && depth === 0) {
      out.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function unquote(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("`") && t.endsWith("`"))) return t.slice(1, -1);
  if (t.startsWith("[") && t.endsWith("]")) return t.slice(1, -1);
  return t;
}

function stripSchemaPrefix(name: string): string {
  const parts = name.split(".");
  return unquote(parts[parts.length - 1]);
}

function findBalanced(s: string, openIdx: number): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = openIdx; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (ch === inStr && s[i - 1] !== "\\") inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") { inStr = ch; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function extractCreateTableBlocks(sql: string): { name: string; body: string; rawAfter: string }[] {
  const blocks: { name: string; body: string; rawAfter: string }[] = [];
  const re = /create\s+(?:unlogged\s+|temporary\s+|temp\s+)?table\s+(?:if\s+not\s+exists\s+)?([^\s(]+)\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql)) !== null) {
    const name = stripSchemaPrefix(m[1]);
    const start = m.index + m[0].length - 1;
    const end = findBalanced(sql, start);
    if (end === -1) continue;
    blocks.push({ name, body: sql.slice(start + 1, end), rawAfter: sql.slice(end + 1, end + 200) });
  }
  return blocks;
}

function extractType(rest: string): { type: string; flags: string } {
  const lower = rest.toLowerCase().trimStart();
  for (const t of COMPOUND_TYPES) {
    if (lower.startsWith(t)) {
      const offset = rest.length - rest.trimStart().length;
      let consumed = offset + t.length;
      let rem = rest.slice(consumed);
      const paren = rem.match(/^\s*\(/);
      if (paren) {
        const pStart = consumed + rem.indexOf("(");
        const pEnd = findBalanced(rest, pStart);
        if (pEnd !== -1) consumed = pEnd + 1;
      }
      const typeStr = rest.slice(offset, consumed).trim().toUpperCase();
      return { type: typeStr, flags: rest.slice(consumed) };
    }
  }
  const m = rest.match(/^\s*([^\s(]+)(\s*\([^)]*\))?/);
  if (!m) return { type: "TEXT", flags: rest };
  let consumed = m[0].length;
  let type = m[1].toUpperCase() + (m[2] ?? "").replace(/\s+/g, "");
  let flags = rest.slice(consumed);
  // handle "TYPE[]" array suffix
  const arr = flags.match(/^\s*\[\s*\]/);
  if (arr) {
    type += "[]";
    flags = flags.slice(arr[0].length);
  }
  return { type: type.toUpperCase(), flags };
}

function parseColumnDef(line: string): { name: string; type: string; flags: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const nm = trimmed.match(/^("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)\s+/);
  if (!nm) return null;
  const name = unquote(nm[1]);
  const rest = trimmed.slice(nm[0].length);
  const { type, flags } = extractType(rest);
  return { name, type, flags };
}

function parseInlineRef(flags: string): { table: string; column: string } | null {
  const m = flags.match(/references\s+([^\s(]+)\s*\(\s*([^\s)]+)\s*\)/i);
  if (!m) return null;
  return { table: stripSchemaPrefix(m[1]), column: unquote(m[2]) };
}

const RESERVED_TOKENS = /^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|CHECK|KEY|INDEX|EXCLUDE|LIKE|PARTITION|INHERITS|WITH)\b/i;

function parseLikeInherits(body: string): string | null {
  const m = body.trim().match(/^LIKE\s+([^\s(]+)/i);
  return m ? stripSchemaPrefix(m[1]) : null;
}

function buildTableFromBody(name: string, body: string, prevTables: SchemaTable[]): SchemaTable {
  const parts = splitTopLevel(body);
  const cols: Column[] = [];
  const pendingFks: { col: string; ref: { table: string; column: string } }[] = [];
  const pendingPks: string[] = [];
  const pendingUniques: string[] = [];

  for (const raw of parts) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const upper = trimmed.toUpperCase();

    const likeRef = parseLikeInherits(trimmed);
    if (likeRef) {
      const src = prevTables.find((t) => t.name === likeRef);
      if (src) cols.push(...src.columns.map((c) => ({ ...c })));
      continue;
    }

    if (/^CONSTRAINT\s+/i.test(trimmed)) {
      const stripped = trimmed.replace(/^CONSTRAINT\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)\s+/i, "");
      const u = stripped.toUpperCase();
      if (u.startsWith("PRIMARY KEY")) {
        const m = stripped.match(/\(([^)]+)\)/);
        if (m) m[1].split(",").map((c) => unquote(c.trim())).forEach((c) => pendingPks.push(c));
      } else if (u.startsWith("FOREIGN KEY")) {
        const m = stripped.match(/foreign\s+key\s*\(([^)]+)\)\s*references\s+([^\s(]+)\s*\(([^)]+)\)/i);
        if (m) {
          const localCols = m[1].split(",").map((c) => unquote(c.trim()));
          const refTable = stripSchemaPrefix(m[2]);
          const refCols = m[3].split(",").map((c) => unquote(c.trim()));
          localCols.forEach((c, i) => pendingFks.push({ col: c, ref: { table: refTable, column: refCols[i] ?? refCols[0] } }));
        }
      } else if (u.startsWith("UNIQUE")) {
        const m = stripped.match(/\(([^)]+)\)/);
        if (m) m[1].split(",").map((c) => unquote(c.trim())).forEach((c) => pendingUniques.push(c));
      }
      continue;
    }

    if (upper.startsWith("PRIMARY KEY")) {
      const m = trimmed.match(/\(([^)]+)\)/);
      if (m) m[1].split(",").map((c) => unquote(c.trim())).forEach((c) => pendingPks.push(c));
      continue;
    }
    if (upper.startsWith("FOREIGN KEY")) {
      const m = trimmed.match(/foreign\s+key\s*\(([^)]+)\)\s*references\s+([^\s(]+)\s*\(([^)]+)\)/i);
      if (m) {
        const localCols = m[1].split(",").map((c) => unquote(c.trim()));
        const refTable = stripSchemaPrefix(m[2]);
        const refCols = m[3].split(",").map((c) => unquote(c.trim()));
        localCols.forEach((c, i) => pendingFks.push({ col: c, ref: { table: refTable, column: refCols[i] ?? refCols[0] } }));
      }
      continue;
    }
    if (upper.startsWith("UNIQUE")) {
      const m = trimmed.match(/\(([^)]+)\)/);
      if (m) m[1].split(",").map((c) => unquote(c.trim())).forEach((c) => pendingUniques.push(c));
      continue;
    }
    if (RESERVED_TOKENS.test(trimmed)) continue;

    const parsed = parseColumnDef(trimmed);
    if (!parsed) continue;
    const flagsUpper = parsed.flags.toUpperCase();
    const ref = parseInlineRef(parsed.flags);
    if (cols.some((c) => c.name === parsed.name)) continue;
    cols.push({
      name: parsed.name,
      type: parsed.type,
      nullable: !/\bNOT\s+NULL\b/.test(flagsUpper),
      isPrimary: /\bPRIMARY\s+KEY\b/.test(flagsUpper),
      isUnique: /\bUNIQUE\b/.test(flagsUpper),
      references: ref ?? undefined,
    });
  }

  for (const pk of pendingPks) { const c = cols.find((x) => x.name === pk); if (c) c.isPrimary = true; }
  for (const u of pendingUniques) { const c = cols.find((x) => x.name === u); if (c) c.isUnique = true; }
  for (const fk of pendingFks) { const c = cols.find((x) => x.name === fk.col); if (c) c.references = fk.ref; }

  return { name, columns: cols };
}

function applyAlters(sql: string, tables: SchemaTable[]) {
  const stmts = splitTopLevel(sql, ";");
  for (const stmt of stmts) {
    const s = stmt.trim();
    if (!/^alter\s+table/i.test(s)) continue;
    const tm = s.match(/^alter\s+table\s+(?:only\s+|if\s+exists\s+)?([^\s]+)\s+([\s\S]+)$/i);
    if (!tm) continue;
    const tname = stripSchemaPrefix(tm[1]);
    const t = tables.find((x) => x.name === tname);
    if (!t) continue;
    const actions = splitTopLevel(tm[2], ",");
    for (const actRaw of actions) {
      const act = actRaw.trim();
      if (!act) continue;

      const addCol = act.match(/^add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)\s+([\s\S]+)$/i);
      if (addCol) {
        const name = unquote(addCol[1]);
        if (t.columns.some((c) => c.name === name)) continue;
        const { type, flags } = extractType(addCol[2]);
        const flagsUpper = flags.toUpperCase();
        t.columns.push({
          name,
          type,
          nullable: !/\bNOT\s+NULL\b/.test(flagsUpper),
          isPrimary: /\bPRIMARY\s+KEY\b/.test(flagsUpper),
          isUnique: /\bUNIQUE\b/.test(flagsUpper),
          references: parseInlineRef(flags) ?? undefined,
        });
        continue;
      }

      const dropCol = act.match(/^drop\s+(?:column\s+)?(?:if\s+exists\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)/i);
      if (dropCol) {
        const name = unquote(dropCol[1]);
        t.columns = t.columns.filter((c) => c.name !== name);
        continue;
      }

      const renameCol = act.match(/^rename\s+(?:column\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)\s+to\s+("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)/i);
      if (renameCol) {
        const from = unquote(renameCol[1]);
        const to = unquote(renameCol[2]);
        const c = t.columns.find((x) => x.name === from);
        if (c) c.name = to;
        continue;
      }

      const alterType = act.match(/^alter\s+(?:column\s+)?("[^"]+"|`[^`]+`|\[[^\]]+\]|\w+)\s+(?:set\s+data\s+)?type\s+([\s\S]+)$/i);
      if (alterType) {
        const name = unquote(alterType[1]);
        const c = t.columns.find((x) => x.name === name);
        if (c) {
          const { type } = extractType(alterType[2]);
          c.type = type;
        }
        continue;
      }

      const addPk = act.match(/^add\s+constraint\s+\S+\s+primary\s+key\s*\(([^)]+)\)/i);
      if (addPk) {
        addPk[1].split(",").map((c) => unquote(c.trim())).forEach((cn) => {
          const c = t.columns.find((x) => x.name === cn);
          if (c) c.isPrimary = true;
        });
        continue;
      }

      const addFk = act.match(/^add\s+constraint\s+\S+\s+foreign\s+key\s*\(([^)]+)\)\s*references\s+([^\s(]+)\s*\(([^)]+)\)/i);
      if (addFk) {
        const localCols = addFk[1].split(",").map((c) => unquote(c.trim()));
        const refTable = stripSchemaPrefix(addFk[2]);
        const refCols = addFk[3].split(",").map((c) => unquote(c.trim()));
        localCols.forEach((cn, i) => {
          const c = t.columns.find((x) => x.name === cn);
          if (c) c.references = { table: refTable, column: refCols[i] ?? refCols[0] };
        });
        continue;
      }

      const addUnique = act.match(/^add\s+constraint\s+\S+\s+unique\s*\(([^)]+)\)/i);
      if (addUnique) {
        addUnique[1].split(",").map((c) => unquote(c.trim())).forEach((cn) => {
          const c = t.columns.find((x) => x.name === cn);
          if (c) c.isUnique = true;
        });
        continue;
      }
    }
  }
}

interface Event {
  pos: number;
  kind: "create" | "drop";
  name: string;
  body?: string;
}

function collectEvents(sql: string): Event[] {
  const events: Event[] = [];
  const createRe = /create\s+(?:unlogged\s+|temporary\s+|temp\s+)?table\s+(?:if\s+not\s+exists\s+)?([^\s(]+)\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = createRe.exec(sql)) !== null) {
    const start = m.index + m[0].length - 1;
    const end = findBalanced(sql, start);
    if (end === -1) continue;
    events.push({ pos: m.index, kind: "create", name: stripSchemaPrefix(m[1]), body: sql.slice(start + 1, end) });
  }
  const dropRe = /drop\s+table\s+(?:if\s+exists\s+)?([^\s;]+)/gi;
  while ((m = dropRe.exec(sql)) !== null) {
    events.push({ pos: m.index, kind: "drop", name: stripSchemaPrefix(m[1]) });
  }
  events.sort((a, b) => a.pos - b.pos);
  return events;
}

export function parseDDL(ddl: string): SchemaTable[] {
  const sql = stripComments(ddl);
  const events = collectEvents(sql);

  const byName = new Map<string, SchemaTable>();
  const order: string[] = [];
  for (const ev of events) {
    if (ev.kind === "drop") {
      byName.delete(ev.name);
      const i = order.indexOf(ev.name);
      if (i >= 0) order.splice(i, 1);
      continue;
    }
    const built = buildTableFromBody(ev.name, ev.body!, Array.from(byName.values()));
    if (!byName.has(ev.name)) order.push(ev.name);
    byName.set(ev.name, built);
  }

  const tables = order.map((n) => byName.get(n)!);
  applyAlters(sql, tables);
  return tables;
}
