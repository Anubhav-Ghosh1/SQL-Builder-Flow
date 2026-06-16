export type JoinType = "INNER" | "LEFT" | "RIGHT" | "FULL" | "CROSS";
export type AggFn = "COUNT" | "SUM" | "AVG" | "MIN" | "MAX" | null;
export type CompareOp = "=" | "!=" | "<" | "<=" | ">" | ">=" | "LIKE" | "ILIKE" | "IN" | "NOT IN" | "BETWEEN" | "IS NULL" | "IS NOT NULL";
export type LogicOp = "AND" | "OR";

export interface SelectedColumn {
  id: string;
  table: string;
  column: string;
  alias?: string;
  agg?: AggFn;
  distinct?: boolean;
}

export interface JoinClause {
  id: string;
  type: JoinType;
  leftTable: string;
  rightTable: string;
  leftCol: string;
  rightCol: string;
}

export interface WhereCondition {
  kind: "cond";
  id: string;
  table: string;
  column: string;
  op: CompareOp;
  value: string;
}

export interface WhereGroup {
  kind: "group";
  id: string;
  op: LogicOp;
  children: WhereNode[];
}

export type WhereNode = WhereCondition | WhereGroup;

export interface OrderBy {
  id: string;
  table: string;
  column: string;
  dir: "ASC" | "DESC";
}

export interface GroupByCol {
  id: string;
  table: string;
  column: string;
}

export interface NodePos {
  x: number;
  y: number;
}

export interface QueryAst {
  id: string;
  baseTable?: string;
  select: SelectedColumn[];
  joins: JoinClause[];
  where: WhereGroup;
  groupBy: GroupByCol[];
  having: WhereGroup;
  orderBy: OrderBy[];
  limit?: number;
  offset?: number;
  distinct?: boolean;
  cte?: { name: string; ast: QueryAst }[];
}

export interface SchemaTable {
  name: string;
  columns: {
    name: string;
    type: string;
    isPrimary?: boolean;
    isUnique?: boolean;
    nullable?: boolean;
    references?: { table: string; column: string };
  }[];
}

export interface DbSchema {
  _id?: string;
  name: string;
  dialect: "postgres";
  tables: SchemaTable[];
}
