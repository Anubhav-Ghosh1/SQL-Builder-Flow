import Link from "next/link";
import { ArrowRight, Database, Sparkles, Wand2, Zap } from "lucide-react";

export default function Home() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-20">
      <header className="text-center">
        <span className="inline-block rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
          QueryForge — Visual SQL Builder
        </span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight text-white sm:text-6xl">
          Build PostgreSQL queries by{" "}
          <span className="bg-gradient-to-r from-accent to-accent2 bg-clip-text text-transparent">drag & drop</span>.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-400">
          Paste your DDL. Drag tables. Pick columns, joins, filters visually — or describe what you want in English. Get
          an optimized query with index suggestions and EXPLAIN insights.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/builder"
            className="group flex items-center gap-2 rounded-lg bg-accent px-5 py-3 font-medium text-white hover:bg-indigo-500"
          >
            Open Builder
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
          <a
            href="https://github.com"
            className="rounded-lg border border-border bg-panel px-5 py-3 font-medium text-gray-200 hover:bg-panel/80"
          >
            GitHub
          </a>
        </div>
      </header>

      <section className="mt-24 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Feature icon={Database} title="Import DDL" desc="Paste CREATE TABLE. Parser builds your schema graph automatically." />
        <Feature icon={Wand2} title="Visual builder" desc="Drag tables to canvas. Auto-joins via FK. Compose subqueries and CTEs." />
        <Feature icon={Sparkles} title="English to SQL" desc="Describe queries in plain language. Claude writes the SQL." />
        <Feature icon={Zap} title="Optimizer" desc="Static rewrites + EXPLAIN-driven index suggestions for hot paths." />
      </section>
    </main>
  );
}

function Feature({ icon: Icon, title, desc }: { icon: any; title: string; desc: string }) {
  return (
    <div className="rounded-xl border border-border bg-panel/60 p-5">
      <Icon className="h-6 w-6 text-accent" />
      <h3 className="mt-3 font-semibold text-white">{title}</h3>
      <p className="mt-1 text-sm text-gray-400">{desc}</p>
    </div>
  );
}
