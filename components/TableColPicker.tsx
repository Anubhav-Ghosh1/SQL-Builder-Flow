"use client";
import Combobox from "./Combobox";

interface TableLite {
  name: string;
  columns: { name: string; type?: string }[];
}

interface Props {
  tables: TableLite[];
  table: string;
  column: string;
  onChange: (table: string, column: string) => void;
}

export default function TableColPicker({ tables, table, column, onChange }: Props) {
  const current = tables.find((t) => t.name === table) ?? tables[0];

  const tableOpts = tables.map((t) => ({
    value: t.name,
    label: t.name,
    sub: `${t.columns.length} cols`,
  }));

  const colOpts = (current?.columns ?? []).map((c) => ({
    value: c.name,
    label: c.name,
    sub: c.type,
  }));

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <Combobox
        value={table}
        options={tableOpts}
        onChange={(v) => {
          const t = tables.find((x) => x.name === v);
          onChange(v, t?.columns[0]?.name ?? column);
        }}
        placeholder="table"
        width="w-36"
        panelWidth="w-72"
      />
      <span className="text-[10px] text-gray-600">.</span>
      <Combobox
        value={column}
        options={colOpts}
        onChange={(v) => onChange(table, v)}
        placeholder="column"
        width="w-40 flex-1"
        panelWidth="w-72"
      />
    </div>
  );
}
