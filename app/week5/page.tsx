"use client";

import { useEffect, useState } from "react";

type StudyCase = { case_id: number; task_id: string; title: string; input: string; expected: string };
type Mode = "baseline" | "guided";
type Result = {
  status?: string;
  model?: string;
  elapsedMs?: number;
  reason?: string;
  proposal?: string;
  error?: string;
  plan?: { steps: string[] };
  flow?: object;
  flowId?: string;
  summary?: string;
  after?: { output: string };
  applicability?: { baselineMatchesExpected: boolean; removedMismatchGate: boolean };
  trace?: { step: string; detail: string; invocation?: string }[];
};

const labels: Record<Mode, string> = { baseline: "仅提供 Skill 目录", guided: "加入人工结构" };
const statuses: Record<string, string> = {
  passed: "公开复核通过", failed: "公开复核失败", unverified: "未完成复核",
  handoff: "转人工", rejected: "编排校验未通过",
};

export default function Week5Page() {
  const [cases, setCases] = useState<StudyCase[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(1);
  const [results, setResults] = useState<Partial<Record<Mode, Result>>>({});
  const [extended, setExtended] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkApplicability, setCheckApplicability] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const signal = controller.signal;
        const index = await fetch("/cases/index.json", { signal });
        if (!index.ok) throw new Error("案例索引加载失败");
        const paths: string[] = await index.json();
        const loaded = await Promise.all(paths.map(async path => {
          const response = await fetch(path, { signal });
          if (!response.ok) throw new Error("案例配置加载失败");
          return response.json() as Promise<StudyCase>;
        }));
        setCases(loaded);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "案例加载失败");
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  async function compare() {
    setBusy(true);
    setResults({});
    setExtended(null);
    try {
      for (const mode of ["baseline", "guided"] as const) {
        let result: Result;
        try {
          const response = await fetch("/api/week5", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ caseNumber: selected, mode,
              ...(mode === "guided" && checkApplicability ? { checkApplicability: true, reuseBaseline: true } : {}) }),
          });
          result = await response.json();
        } catch {
          result = { error: "请求未完成" };
        }
        setResults(previous => ({ ...previous, [mode]: result }));
      }
    } finally {
      setBusy(false);
    }
  }

  const current = cases.find(item => item.case_id === selected);
  async function extend() {
    if (results.guided?.status !== "passed" || !results.guided.flowId) return;
    setBusy(true);
    setExtended(null);
    try {
      const response = await fetch("/api/week5", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseNumber: selected, mode: "recursive", parent: results.guided.flowId }),
      });
      setExtended(await response.json());
    } catch {
      setExtended({ error: "递归编排请求未完成" });
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!current || !results.baseline || !results.guided) return;
    const blob = new Blob([JSON.stringify({ task: current.task_id, input: current.input, expected: current.expected,
      baseline: results.baseline, guided: results.guided, ...(extended && { recursive: extended }) }, null, 2)], { type: "application/json" });
    const address = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = address;
    link.download = `week5-${current.task_id}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(address), 1000);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-5 py-8">
      <h1 className="text-2xl font-semibold">人工结构影响 LLM 编排</h1>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="study-case">EvoAgentBench 案例</label>
        <select id="study-case" className="rounded border border-neutral-400 bg-transparent p-2"
          value={selected} disabled={busy} onChange={event => {
            setSelected(Number(event.target.value)); setResults({}); setExtended(null);
          }}>
          {cases.map(item => <option key={item.case_id} value={item.case_id}>{item.title}</option>)}
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={checkApplicability} disabled={busy} onChange={event => {
            setCheckApplicability(event.target.checked); setResults({}); setExtended(null);
          }} />
          按基线结果调整人工结构
        </label>
        <button className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50"
          type="button" disabled={busy || !current} onClick={compare}>
          {busy ? "运行中…" : "运行两组编排"}
        </button>
        {results.baseline && results.guided && <button className="rounded border border-neutral-400 px-3 py-2"
          type="button" onClick={download}>下载对照回执</button>}
        {results.guided?.status === "passed" && <button className="rounded border border-neutral-400 px-3 py-2"
          type="button" disabled={busy} onClick={extend}>复用已验证流程</button>}
      </div>
      {error && <p role="alert">{error}</p>}
      {current && <section className="space-y-2 rounded border border-neutral-400 p-4">
        <h2 className="font-semibold">公开输入</h2>
        <pre className="overflow-x-auto whitespace-pre-wrap">{current.input}</pre>
        <p>期望输出 <code>{current.expected}</code></p>
      </section>}
      <div className="grid gap-4 md:grid-cols-2">
        {(["baseline", "guided"] as const).map(mode => {
          const result = results[mode];
          return <section key={mode} className="min-w-0 space-y-3 rounded border border-neutral-400 p-4">
            <h2 className="font-semibold">{labels[mode]}</h2>
            {result && (result.error ? <p role="alert">{result.error}</p> : <>
              <p role="status">{statuses[result.status ?? ""] ?? result.status}</p>
              <p>{result.model} · {result.elapsedMs} ms</p>
              {result.applicability && <p>{result.applicability.removedMismatchGate
                ? "原输出已正确，本次执行跳过失败经验匹配。"
                : result.applicability.baselineMatchesExpected ? "原输出已正确，流程可直接复核。"
                  : "原输出与期望不同，本次执行保留失败经验匹配。"}</p>}
              {result.plan && <p className="break-words">{result.plan.steps.join(" → ")}</p>}
              {result.flowId && <p className="break-all">动态注册 ID <code>{result.flowId}</code></p>}
              {result.flow && <details><summary>引擎执行的流程 JSON</summary>
                <pre className="overflow-x-auto">{JSON.stringify(result.flow, null, 2)}</pre>
              </details>}
              {result.reason && <p>{result.reason}</p>}
              {result.proposal && <pre className="overflow-x-auto whitespace-pre-wrap">{result.proposal}</pre>}
              {result.after && <p>实际修订输出 <code>{result.after.output}</code></p>}
              {result.trace && <ol className="space-y-2">
                {result.trace.map((entry, index) => <li key={index} className="break-words">
                  <strong>{entry.step}</strong> · {entry.detail}
                  {entry.invocation && <div className="text-sm">后端调用 ID <code>{entry.invocation}</code></div>}
                </li>)}
              </ol>}
            </>)}
          </section>;
        })}
      </div>
      {extended && <section className="space-y-2 rounded border border-neutral-400 p-4">
        <h2 className="font-semibold">递归复用</h2>
        <p>{extended.error ?? extended.reason ?? statuses[extended.status ?? ""] ?? extended.status}</p>
        {extended.plan && <p className="break-words">{extended.plan.steps.join(" → ")}</p>}
        {extended.summary && <p className="break-words">{extended.summary}</p>}
        {extended.flow && <details><summary>递归流程 JSON</summary>
          <pre className="overflow-x-auto">{JSON.stringify(extended.flow, null, 2)}</pre>
        </details>}
      </section>}
    </main>
  );
}
