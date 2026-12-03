import { createHash } from "node:crypto";
import { askModel } from "../model";

const system = "Solve competitive-programming problems in Python 3. Return one complete Python submission, without explanation or tests. Respect the starter interface for function-call tasks and read stdin and write stdout for other tasks.";

async function backend(path: string, payload?: object) {
  const origin = process.env.CASE_BACKEND_URL ?? "http://127.0.0.1:39915";
  const response = await fetch(origin + path, {
    cache: "no-store", signal: AbortSignal.timeout(payload ? 460000 : 10000),
    ...(payload && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }),
  });
  if (!response.ok) throw new Error(`课程后端 HTTP ${response.status}`);
  const data = await response.json();
  if (data.result === false) throw new Error(`课程后端未生成回执 · ${data.message ?? "unknown"}`);
  return data;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"))) {
    return Response.json({ error: "仅接受同源请求" }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return Response.json({ error: "请求必须为 JSON" }, { status: 415 });
  }
  let body: { task?: string; stage?: string; errorCode?: number } | null;
  try { body = await request.json(); } catch { return Response.json({ error: "请求必须为 JSON" }, { status: 400 }); }
  const task = body?.task;
  const stage = body?.stage;
  if (typeof task !== "string" || !/^[A-Za-z0-9_]{1,32}$/.test(task) || (stage !== "baseline" && stage !== "revision")) {
    return Response.json({ error: "题号或候选阶段无效" }, { status: 400 });
  }
  try {
    const start = Date.now();
    const taskPath = `/api/week5-full/${task}`;
    const revision = stage === "revision";
    const definition = await backend(taskPath + (revision ? "?includeBaseline=true" : ""));
    if (definition.task_id !== task || typeof definition.statement !== "string") {
      throw new Error("课程后端没有返回冻结题面");
    }
    if (revision && typeof definition.baseline_code !== "string") throw new Error("缺少待修订基线");
    const ready = revision ? definition.has_revision : definition.has_baseline;
    let code: string | undefined;
    let generation;
    if (!ready) {
      const proposal = await askModel({
        task, title: definition.title, statement: definition.statement, starter_code: definition.starter_code,
        function_name: definition.function,
        ...(revision ? { previous_submission: definition.baseline_code, judge_error_code: body?.errorCode ?? null,
          instruction: "The previous submission failed official tests. Diagnose from the task and code, then give one revised submission." } : {}),
      }, { system, maxTokens: 10000 });
      const original = proposal.content;
      code = (original.match(/```(?:python|py)?\s*\n([\s\S]+?)```/i)?.[1] ?? original).trim() + "\n";
      generation = { model: proposal.model, usage: proposal.usage, attempts: proposal.attempt,
        proposal_sha256: createHash("sha256").update(original).digest("hex") };
    }
    const native = await backend(taskPath + "/judge", { stage, ...(code ? { code } : {}) });
    if (native.task_id !== task || native.stage !== stage || native.native_node !== "WEEK5_FULL_JUDGE_EVENT" || !native.invocation) {
      throw new Error("正式判题未返回匹配的原生回执");
    }
    return Response.json({ ...native, ...(generation ? { generation } : {}), reused_saved_program: ready, elapsed_ms: Date.now() - start });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "正式判题请求失败" }, { status: 502 });
  }
}
