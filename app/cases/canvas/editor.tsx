"use client";

import Link from "next/link";
import {useEffect, useState} from "react";
import styles from "./editor.module.css";

const initialOrder = ["WEEK5_RUN_BASELINE", "WEEK5_MATCH_EXPERIENCE", "WEEK5_RUN_CANDIDATE", "WEEK5_VERIFY"];
const labels: Record<string, string> = {
  WEEK5_RUN_BASELINE: "运行原程序",
  WEEK5_MATCH_EXPERIENCE: "匹配经验",
  WEEK5_RUN_CANDIDATE: "运行修订",
  WEEK5_VERIFY: "复核输出",
  WEEK5_SUMMARIZE: "生成摘要",
};
const short = (reference: string) => reference.split("/").at(-1) ?? reference;
const signature = (...keys: string[]) => keys.map(name => ({ name, type: "String", notnull: true }));

type Port = {name: string; type: string; notnull?: boolean};
type Skill = {id: string; title: string; params: Port[]; results: Port[]};
type Example = {title: string; input: string; expected: string};
type Receipt = {
  executionId: string;
  caseNumber: number;
  executedSkills: string[];
  verification: {before: string; after: string; expected: string; passed: boolean};
};

export default function CanvasEditor({initialCase}: {initialCase: number}) {
  const [number, setNumber] = useState(initialCase);
  const [catalog, setCatalog] = useState<Skill[]>([]);
  const [edits, setEdits] = useState<Record<number, string[]>>({});
  const order = edits[number] ?? initialOrder;
  const [examples, setExamples] = useState<Record<number, Example>>({});
  const [submitted, setSubmitted] = useState<object>();
  const [result, setResult] = useState<Receipt>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragged, setDragged] = useState<string>();
  const example = examples[number];

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/cases/canvas", {signal: controller.signal}).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setCatalog(body.skills);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause.message || "加载原生 Skill 失败");
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/cases/${number}`, {signal: controller.signal}).then(async response => {
      const body = await response.json();
      if (!response.ok || !body.case_definition) throw new Error(body.error || "读取案例失败");
      setExamples(current => ({...current, [number]: body.case_definition}));
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause.message || "读取案例失败");
    });
    return () => controller.abort();
  }, [number]);

  function edit(next: string[]) {
    setEdits(current => ({...current, [number]: next}));
    setError("");
  }

  function move(skill: string, to: number) {
    const from = order.indexOf(skill);
    if (from < 0 || to < 0 || to >= order.length || from === to || busy) return;
    const next = order.slice();
    next.splice(from, 1);
    next.splice(to, 0, skill);
    edit(next);
  }

  async function run() {
    if (!example || !catalog.length) return;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const name = "W5_" + crypto.randomUUID().replaceAll("-", "");
      const nodes = order.map(key => {
        const skill = catalog.find(candidate => short(candidate.id) === key);
        if (!skill) throw new Error("画布包含已不可用的原生 Skill");
        return {id: key, type: "flow", reference: skill.id, title: labels[key] ?? skill.title,
          params: skill.params, results: skill.results};
      });
      const chain = ["start", ...order, "end"];
      const routes = chain.slice(1).map((target, index) => ({source: chain[index], target, condition: "true"}));
      const flow = {id: `@week5.generated/${name}`, name, type: "flow", title: example.title,
        params: signature("structure", "expected", "experience"),
        results: signature("baselineReceipt", "candidateReceipt", "verification"), nodes, routes};
      const body = {caseNumber: number, flow};
      setSubmitted(body);
      const response = await fetch("/api/cases/canvas", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
      const receipt = await response.json();
      if (!response.ok) throw new Error(receipt.error);
      if (receipt.caseNumber !== number || !Array.isArray(receipt.executedSkills)) throw new Error("引擎未返回画布执行轨迹");
      setResult(receipt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "画布执行失败");
    } finally {
      setBusy(false);
    }
  }

  return <main className={styles.page}>
    <Link className={styles.back} href="/cases">返回案例列表</Link>
    <header className={styles.header}>
      <div><h1>案例流程画布</h1><p>{example?.title ?? "正在读取固定输入"}</p></div>
      <label>案例<select value={number} disabled={busy} onChange={event => {
        setNumber(Number(event.target.value)); setError(""); setResult(undefined); setSubmitted(undefined);
      }}>{Array.from({length: 10}, (_, index) => <option key={index} value={index + 1}>案例 {index + 1}</option>)}</select></label>
    </header>
    <div className={styles.workspace}>
      <aside className={styles.palette}>
        <h2>原生 Skill</h2>
        {catalog.map(skill => <button type="button" key={skill.id} disabled={busy || order.includes(short(skill.id))}
          onClick={() => edit([...order, short(skill.id)])}>添加{labels[short(skill.id)] ?? skill.title}</button>)}
      </aside>
      <section className={styles.board} aria-label="可编辑流程画布">
        <div className={styles.boardHeader}><h2>流程编排</h2><span>拖动节点或用箭头调整顺序</span></div>
        <ol className={styles.chain} aria-label="画布节点顺序">
          <li className={styles.terminal}>开始</li>
          {order.map((skill, index) => <li className={`${styles.node} ${dragged === skill ? styles.dragged : ""}`} key={skill}
            draggable={!busy} onDragStart={event => {event.dataTransfer.setData("text/plain", skill); setDragged(skill);}}
            onDragEnd={() => setDragged(undefined)} onDragOver={event => event.preventDefault()} onDrop={event => {
              event.preventDefault(); move(event.dataTransfer.getData("text/plain"), index); setDragged(undefined);
            }}>
            <strong>{labels[skill] ?? skill}</strong>
            <div className={styles.actions}>
              <button type="button" aria-label={`上移${labels[skill]}`} disabled={busy || index === 0} onClick={() => move(skill, index - 1)}>↑</button>
              <button type="button" aria-label={`下移${labels[skill]}`} disabled={busy || index === order.length - 1} onClick={() => move(skill, index + 1)}>↓</button>
              <button type="button" aria-label={`删除${labels[skill]}`} disabled={busy} onClick={() => edit(order.filter(key => key !== skill))}>×</button>
            </div>
          </li>)}
          <li className={styles.terminal}>结束</li>
        </ol>
        <div className={styles.footer}>
          <button type="button" onClick={() => edit(initialOrder)} disabled={busy}>重置流程</button>
          <button className={styles.run} type="button" onClick={run} disabled={busy || !example || !catalog.length || !order.length}>{busy ? "正在执行…" : "运行当前画布"}</button>
        </div>
      </section>
      <aside className={styles.evidence}>
        <h2>固定输入</h2>
        <pre>{example?.input}</pre>
        <h2>原生执行回执</h2>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!result && !error && <p>运行后显示引擎实际完成的节点。</p>}
        {result && <div role="status">
          <strong>{result.verification.passed ? "复核通过" : "复核失败"}</strong>
          <ol aria-label="原生执行顺序">{result.executedSkills.map(skill => <li key={skill}>{labels[skill] ?? skill}</li>)}</ol>
          <dl>
            <div><dt>原输出</dt><dd>{result.verification.before}</dd></div>
            <div><dt>修订输出</dt><dd>{result.verification.after}</dd></div>
            <div><dt>期望输出</dt><dd>{result.verification.expected}</dd></div>
          </dl>
          <small>调用号 {result.executionId}</small>
        </div>}
        {submitted && <details><summary>本次请求 JSON</summary><pre>{JSON.stringify(submitted, null, 2)}</pre></details>}
      </aside>
    </div>
  </main>;
}
