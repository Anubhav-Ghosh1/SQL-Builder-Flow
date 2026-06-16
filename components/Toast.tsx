"use client";
import { useEffect } from "react";
import { useBuilder } from "@/store/builder";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export default function Toast() {
  const toast = useBuilder((s) => s.toast);
  const setToast = useBuilder((s) => s.setToast);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast, setToast]);

  if (!toast) return null;

  const Icon = toast.kind === "success" ? CheckCircle2 : toast.kind === "error" ? AlertCircle : Info;
  const color =
    toast.kind === "success"
      ? "text-emerald-300 border-emerald-500/40 bg-emerald-500/10"
      : toast.kind === "error"
      ? "text-red-300 border-red-500/40 bg-red-500/10"
      : "text-accent border-accent/40 bg-accent/10";

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 fade-up">
      <div className={`pointer-events-auto flex items-center gap-2 rounded-lg border px-3 py-2 text-xs shadow-xl backdrop-blur ${color}`}>
        <Icon className="h-4 w-4 shrink-0" />
        <span className="max-w-xs">{toast.msg}</span>
        <button onClick={() => setToast(null)} className="ml-2 opacity-60 hover:opacity-100">
          <X className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
