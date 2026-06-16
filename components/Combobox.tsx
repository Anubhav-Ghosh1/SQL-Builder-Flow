"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search } from "lucide-react";

export interface ComboOption {
  value: string;
  label: string;
  sub?: string;
}

interface Props {
  value: string;
  options: ComboOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  width?: string;
  panelWidth?: string;
}

export default function Combobox({
  value,
  options,
  onChange,
  placeholder = "Select…",
  emptyText = "No matches",
  width = "w-32",
  panelWidth = "w-64",
}: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return options;
    return options.filter((o) => o.label.toLowerCase().includes(s) || o.sub?.toLowerCase().includes(s));
  }, [q, options]);

  // position portal panel under trigger
  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const update = () => setRect(triggerRef.current!.getBoundingClientRect());
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node)) return;
      const panel = document.getElementById("combobox-portal");
      if (panel?.contains(e.target as Node)) return;
      setOpen(false);
    };
    window.addEventListener("mousedown", onClick);
    return () => window.removeEventListener("mousedown", onClick);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQ("");
      setHighlight(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (highlight >= filtered.length) setHighlight(Math.max(0, filtered.length - 1));
    const li = listRef.current?.children[highlight] as HTMLElement | undefined;
    li?.scrollIntoView({ block: "nearest" });
  }, [highlight, filtered]);

  const current = options.find((o) => o.value === value);

  // compute portal position
  const panelStyle = (() => {
    if (!rect) return {};
    const panelPxWidth = 260;
    const spaceRight = window.innerWidth - rect.left;
    const left = spaceRight < panelPxWidth + 16 ? rect.right - panelPxWidth : rect.left;
    const top = rect.bottom + 4;
    return { position: "fixed" as const, top, left, minWidth: rect.width, zIndex: 99999 };
  })();

  return (
    <div className={`relative min-w-0 ${width}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex h-7 w-full items-center justify-between gap-1 rounded-md border bg-bg px-2 text-[11px] font-mono text-gray-100 hover:border-gray-600 focus:outline-none ${open ? "border-accent" : "border-border"}`}
        title={current?.label ?? placeholder}
      >
        <span className="truncate">{current?.label ?? <span className="text-gray-500">{placeholder}</span>}</span>
        <ChevronDown className={`h-3 w-3 shrink-0 text-gray-500 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && rect && createPortal(
        <div
          id="combobox-portal"
          style={panelStyle}
          className={`${panelWidth} max-w-[90vw] overflow-hidden rounded-lg border border-border bg-panel shadow-2xl`}
        >
          <div className="relative border-b border-border">
            <Search className="absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-500" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((h) => Math.min(filtered.length - 1, h + 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((h) => Math.max(0, h - 1)); }
                else if (e.key === "Enter") { e.preventDefault(); const o = filtered[highlight]; if (o) { onChange(o.value); setOpen(false); } }
                else if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
              }}
              placeholder="Search…"
              className="h-7 w-full bg-transparent pl-7 pr-2 text-[11px] text-gray-100 outline-none placeholder:text-gray-500"
            />
          </div>
          <ul ref={listRef} className="scrollbar max-h-60 overflow-y-auto py-0.5">
            {filtered.length === 0 && (
              <li className="px-2.5 py-2 text-[10px] text-gray-500">{emptyText}</li>
            )}
            {filtered.map((o, i) => {
              const isSel = o.value === value;
              const isHl = i === highlight;
              return (
                <li key={o.value}>
                  <button
                    type="button"
                    onMouseEnter={() => setHighlight(i)}
                    onClick={() => { onChange(o.value); setOpen(false); }}
                    className={`group flex w-full items-center gap-2 px-2.5 py-1 text-left font-mono ${isHl ? "bg-accent/15" : ""} ${isSel ? "text-accent" : "text-gray-200"}`}
                  >
                    <span className="flex-1 truncate text-[11px]">{o.label}</span>
                    {o.sub && (
                      <span className="max-w-[110px] shrink-0 truncate text-[9px] uppercase tracking-wider text-gray-500 group-hover:text-gray-400">
                        {o.sub}
                      </span>
                    )}
                    {isSel && <Check className="h-3 w-3 shrink-0 text-accent" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
}
