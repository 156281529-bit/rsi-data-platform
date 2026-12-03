"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./page.module.css";
import {runFrontendCase} from "./flow";

type Case = {
  id: string; case_id: number; task_id: string; title: string; input: string; expected: string;
  previous_output: string; adjustment: string; why: string; limitation: string;
  human_role: string; panels: string[]; flow: string[]; run_endpoint: string;
};
type Result = {
  case_id: number; before: string; after: string; expected: string; passed: boolean;
  mode: string; trace: {stage: string; output?: string; passed?: boolean}[];
};

export default function Cases() {
  const [cases, setCases] = useState<Case[]>([]);
  const [selected, setSelected] = useState(1);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(Array.from({length: 10}, (_, i) =>
      fetch(`/cases/case${i + 1}.json`, {signal: controller.signal}).then(r => {
        if (!r.ok) throw new Error("案例配置读取失败");
        return r.json() as Promise<Case>;
      }))).then(setCases).catch(e => { if (e.name !== "AbortError") setError(e.message); });
    return () => controller.abort();
  }, []);
  const current = cases.find(c => c.case_id === selected);
  const result = results[selected];
  async function run() {
    if (!current) return;
    setBusy(true); setError("");
    try {
      const data = await runFrontendCase(current);
      setResults(old => ({...old, [current.case_id]: data}));
    } catch (e) { setError(e instanceof Error ? e.message : "执行失败"); }
    finally { setBusy(false); }
  }
  async function runAll() {
    setBusy(true); setError("");
    try {
      for (const definition of cases) {
        const data = await runFrontendCase(definition);
        setResults(old => ({...old, [definition.case_id]: data}));
      }
    } catch (e) {setError(e instanceof Error ? e.message : "执行失败");}
    finally {setBusy(false);}
  }
  return <main className={styles.main}>
    <header><p>第四周个人任务 · 人工经验编排</p><h1>十条案例的调整与验证</h1>
      <p>逐条查看前后端配置、同输入运行结果与原因分析。</p>
      <button disabled={busy || cases.length !== 10} onClick={runAll}>
        {busy ? "运行中…" : "运行全部 10 条"}
      </button>
      <p role="status">本轮已通过 {Object.values(results).filter(r => r.passed).length}/10 条</p>
    </header>
    <nav aria-label="案例选择">{cases.map(c => <button key={c.case_id}
      aria-pressed={selected === c.case_id} onClick={() => setSelected(c.case_id)}>
      案例 {c.case_id}</button>)}</nav>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {current && <>
      <section className={styles.heading}><div><h2>{current.title}</h2>
        <p>{current.human_role}</p></div>
        <button disabled={busy} onClick={run}>{busy ? "运行中…" : "运行本条案例"}</button></section>
      <ol className={styles.flow}>{current.flow.map(stage => <li key={stage}>{stage}</li>)}</ol>
      <div className={styles.grid}>
        <section><h3>公开输入与期望</h3><pre>{current.input}</pre>
          <p>期望输出</p><pre>{current.expected}</pre></section>
        <section><h3>人工参与的调整</h3><p>{current.adjustment}</p>
          <Link href={`/cases/canvas?case=${selected}`}>打开案例流程画布</Link>
          <a href={`/cases/case${selected}.json`} download>前端 case{selected}.json</a>
          <a href={`/api/cases/${selected}`} target="_blank" rel="noreferrer">后端 case{selected}.json</a>
        </section>
        <section><h3>运行结果</h3>
          {result ? <><p role="status">{result.passed ? "修订后通过本条公开输入" : "修订后未通过"}</p>
            <p>原程序</p><pre>{result.before}</pre><p>修订后</p><pre>{result.after}</pre>
            <p>执行模式 · {result.mode === "live_rsi_flow" ? "真实 RSI-Flow 调度" : "人工确认结构的公开程序重放"}</p>
          </> : <p>点击“运行本条案例”执行前后两个程序。</p>}
        </section>
        <section><h3>为什么会这样</h3><p>{current.why}</p>
          {current.limitation && <p className={styles.note}>{current.limitation}</p>}</section>
      </div>
    </>}
  </main>;
}
