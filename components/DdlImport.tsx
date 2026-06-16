"use client";
import { useRef, useState } from "react";
import { useBuilder } from "@/store/builder";
import { Upload, Loader2, FileCode2, FolderOpen, X } from "lucide-react";

const SAMPLE = `CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id),
  total NUMERIC(10,2),
  status VARCHAR(20),
  created_at TIMESTAMP
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200),
  price NUMERIC(10,2),
  stock INTEGER
);

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id),
  product_id INTEGER REFERENCES products(id),
  qty INTEGER,
  price NUMERIC(10,2)
);`;

type Tab = "paste" | "file";

export default function DdlImport() {
  const [tab, setTab] = useState<Tab>("paste");
  const [ddl, setDdl] = useState(SAMPLE);
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const setSchema = useBuilder((s) => s.setSchema);
  const resetAst = useBuilder((s) => s.resetAst);
  const setToast = useBuilder((s) => s.setToast);
  const schema = useBuilder((s) => s.schema);

  function loadFile(file: File) {
    if (!file.name.match(/\.(sql|txt|ddl)$/i)) {
      setToast({ msg: "Only .sql / .txt / .ddl files accepted", kind: "error" });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setDdl(text);
      setFileName(file.name);
      setTab("paste");
    };
    reader.readAsText(file);
  }

  async function importDdl() {
    setLoading(true);
    try {
      const r = await fetch("/api/parse-ddl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ddl }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      if (!data.tables?.length) throw new Error("No tables found in DDL");
      setSchema({ name: fileName?.replace(/\.(sql|txt|ddl)$/i, "") ?? "Imported", dialect: "postgres", tables: data.tables });
      resetAst();
      setToast({ msg: `Imported ${data.tables.length} tables`, kind: "success" });
    } catch (e: any) {
      setToast({ msg: e.message, kind: "error" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      {/* header */}
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-gray-500">
          <FileCode2 className="h-3 w-3" /> DDL Import
        </h3>
        <button onClick={() => setDdl(SAMPLE)} className="text-[10px] text-accent hover:underline">
          Load sample
        </button>
      </div>

      {/* tabs */}
      <div className="flex rounded-md border border-border bg-bg/60 p-0.5">
        {(["paste", "file"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded py-1 text-[10px] font-semibold uppercase tracking-wider transition ${
              tab === t ? "bg-accent text-white" : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {t === "paste" ? "Paste SQL" : "Upload File"}
          </button>
        ))}
      </div>

      {tab === "paste" && (
        <>
          {fileName && (
            <div className="flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/10 px-2 py-1">
              <FileCode2 className="h-3 w-3 text-accent" />
              <span className="flex-1 truncate text-[10px] text-accent">{fileName}</span>
              <button onClick={() => { setFileName(null); setDdl(SAMPLE); }} className="text-gray-500 hover:text-gray-300">
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
          <textarea
            value={ddl}
            onChange={(e) => setDdl(e.target.value)}
            placeholder="CREATE TABLE ..."
            spellCheck={false}
            className="scrollbar h-48 w-full resize-none rounded-md border border-border bg-bg p-2 font-mono text-[11px] leading-relaxed text-gray-200 outline-none focus:border-accent"
          />
        </>
      )}

      {tab === "file" && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f) loadFile(f);
          }}
          onClick={() => fileRef.current?.click()}
          className={`flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed transition ${
            dragging ? "border-accent bg-accent/10" : "border-border bg-bg/40 hover:border-gray-600 hover:bg-bg/60"
          }`}
        >
          <FolderOpen className={`h-8 w-8 ${dragging ? "text-accent" : "text-gray-500"}`} />
          <p className="text-center text-xs text-gray-400">
            <span className="font-semibold text-accent">Click to browse</span> or drag & drop
          </p>
          <p className="text-[10px] text-gray-600">.sql · .txt · .ddl</p>
          <input
            ref={fileRef}
            type="file"
            accept=".sql,.txt,.ddl"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.target.value = "";
            }}
          />
        </div>
      )}

      <button
        disabled={loading || !ddl.trim()}
        onClick={importDdl}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-accent to-accent2 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:shadow-accent/40 disabled:opacity-50"
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {loading ? "Importing…" : schema ? "Re-import schema" : "Import schema"}
      </button>
    </div>
  );
}
