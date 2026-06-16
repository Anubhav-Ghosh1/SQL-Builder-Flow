"use client";
import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import Canvas from "@/components/Canvas";
import QueryBuilder from "@/components/QueryBuilder";
import PipelineBuilder from "@/components/PipelineBuilder";
import SqlOutput from "@/components/SqlOutput";
import NlInput from "@/components/NlInput";
import TopBar from "@/components/TopBar";
import Toast from "@/components/Toast";
import { Workflow, Table2, Sliders } from "lucide-react";

type Tab = "canvas" | "pipeline" | "builder";

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: "canvas",   label: "Canvas",   icon: Table2 },
  { id: "pipeline", label: "Pipeline", icon: Workflow },
  { id: "builder",  label: "Builder",  icon: Sliders },
];

export default function BuilderPage() {
  const [tab, setTab] = useState<Tab>("pipeline");

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <TopBar />
      <NlInput />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar />

        <div className="flex flex-1 flex-col overflow-hidden">
          {/* tab bar */}
          <div className="flex items-center gap-1 border-b border-border bg-panel/40 px-3 py-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    tab === t.id
                      ? "bg-accent/20 text-accent"
                      : "text-gray-400 hover:bg-bg/60 hover:text-gray-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* main area */}
          <div className="flex flex-1 overflow-hidden">
            {tab === "canvas" && (
              <div className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1"><Canvas /></div>
                <div className="h-[42%] min-h-[260px] border-t border-border"><SqlOutput /></div>
              </div>
            )}

            {tab === "pipeline" && (
              <div className="flex flex-1 overflow-hidden">
                <div className="scrollbar flex-1 overflow-y-auto">
                  <PipelineBuilder />
                </div>
                <div className="w-[420px] shrink-0 border-l border-border">
                  <SqlOutput />
                </div>
              </div>
            )}

            {tab === "builder" && (
              <div className="flex flex-1 overflow-hidden">
                <div className="flex-1 overflow-hidden"><Canvas /></div>
                <div className="w-[480px] shrink-0 overflow-hidden">
                  <QueryBuilder />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <Toast />
    </div>
  );
}
