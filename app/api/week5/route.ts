import { randomUUID } from "node:crypto";
import { askModel } from "./model";
import { randomCompatibleStructure, retrieveStructure, type TransferProfile } from "./retrieve-structure";

type Mode = "baseline" | "signature" | "guided" | "concise" | "recursive" | "direct" | "random" | "retrieval" | "recursive_suite";
type NativeReceipt = { output: string; invocation: string };
type NativeRun = {
  flowId: string;
  flow: object;
  order: string[];
  baselineReceipt: NativeReceipt;
  candidateReceipt: NativeReceipt;
  verification: { expected: string; passed: boolean };
  summary?: string;
  suite?: object[];
  applicability?: object;
};

const structureRules = [
  "根据同一公开输入复跑基线后，使用经验匹配节点核对判定依据，再执行一次归档候选。",
  "用同一输入复核修订结果，保留之前和之后的回执。",
];

const signatureTemplate = {
  params: [{ name: "输入名按所选 Skill 的 params 原样填写", type: "String", notnull: true }],
  results: [{ name: "输出名按所选 Skill 的 results 原样填写", type: "String", notnull: true }],
  rules: "根流程按 contract 的输入输出名单逐项填写。节点的 params 和 results 逐项复制所选 Skill 在 native_skills 中的同名参数，空签名写 []。每项都写 name、type、notnull。只用同名参数连接，不添加 value、source、ref、target 或节点路径来绑定参数。",
};

function backend() {
  return process.env.CASE_BACKEND_URL ?? "http://127.0.0.1:39915";
}

async function backendJson(path: string, body?: object) {
  const response = await fetch(backend() + path, {
    cache: "no-store", signal: AbortSignal.timeout(30000),
    ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok || data.result === false) {
    const detail = typeof data.message === "string" ? data.message.slice(0, 250) : "";
    throw new Error(`RSI-Flow 返回 HTTP ${response.status}${detail ? " · " + detail : ""}`);
  }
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
  let body: { caseNumber?: number; mode?: Mode; parent?: string; library?: string; probe?: string;
    checkApplicability?: boolean; reuseBaseline?: boolean; study?: string } | null;
  try { body = await request.json(); } catch { return Response.json({ error: "请求必须为 JSON" }, { status: 400 }); }
  const number = body?.caseNumber;
  const mode = body?.mode;
  const transfer = mode === "direct" || mode === "random" || mode === "retrieval";
  const diverse = body?.library === "diverse";
  const checkApplicability = body?.checkApplicability === true;
  const reuseBaseline = body?.reuseBaseline === true;
  const humanStudy = body?.study === "human_structure";
  const prospective = body?.study === "prospective_structure";
  const guided = mode === "guided" || mode === "concise";
  const probe = body?.probe;
  const suite = mode === "recursive_suite";
  const recursive = mode === "recursive" || suite;
  const parent = recursive ? body?.parent : undefined;
  if (typeof number !== "number" || !Number.isInteger(number) ||
      (prospective ? number < 20 || number > 31 :
        transfer || suite || humanStudy ? number < 11 || number > (suite ? 12 : 19) : number < 1 || number > 10) ||
      (!transfer && !recursive && mode !== "baseline" && mode !== "signature" && !guided) ||
      (body?.study !== undefined && (!(humanStudy || prospective) || (mode !== "signature" && !guided))) ||
      (mode === "concise" && !prospective) ||
      (diverse && !transfer) ||
      (checkApplicability && !(guided || mode === "retrieval" || (humanStudy || prospective) && mode === "signature")) ||
      (reuseBaseline && !checkApplicability) ||
      (probe !== undefined && (number > 12 ||
        !(humanStudy && (probe === "regression" || probe === "acceptance") || diverse && probe === "regression"))) ||
      (recursive && (typeof parent !== "string" || !/^@week5\.generated\/W5_[a-f0-9]{32}$/.test(parent)))) {
    return Response.json({ error: "案例号、实验组或复用流程编号无效" }, { status: 400 });
  }
  const started = Date.now();
  try {
    const name = "W5_" + randomUUID().replaceAll("-", "");
    const flowId = "@week5.generated/" + name;
    const [catalog, data] = await Promise.all([
      backendJson("/api/week5-engine/catalog" + (parent ? `?parent=${encodeURIComponent(parent)}` : "")),
      backendJson(`/api/cases/${number}`),
    ]);
    const definition = data.case_definition;
    if (definition?.case_id !== number || !Array.isArray(catalog.skills)) {
      throw new Error("课程后端未返回案例和原生 Skill 目录");
    }
    if (suite && !definition.regression) throw new Error("案例没有已冻结的回归输入");
    const availableSkills = parent
      ? catalog.skills.filter((skill: { id: string }) => skill.id === parent || skill.id.endsWith("/WEEK5_SUMMARIZE"))
      : catalog.skills;
    const catalogIds = catalog.skills.map((skill: { id: string }) => skill.id);
    const profile: TransferProfile | undefined = transfer ? definition.transfer_profile : undefined;
    if (transfer && (!profile || !Array.isArray(profile.constraintTags) || !Array.isArray(profile.failureTags))) {
      throw new Error("留出案例没有已冻结的题目约束和失败类型");
    }
    const fixture = probe ? definition[probe] : definition;
    if (!fixture) throw new Error("请求的复核输入没有冻结回执");
    const baselineAlreadyCorrect = probe === "regression";
    const retrieval = mode === "retrieval" && profile ? retrieveStructure(profile, catalogIds, diverse, baselineAlreadyCorrect) : undefined;
    const randomControl = mode === "random" ? randomCompatibleStructure(number, catalogIds, diverse, probe) : undefined;
    const structure = retrieval?.chosen ?? randomControl?.chosen;
    const useTemplates = mode === "signature" || transfer || suite || humanStudy || prospective;
    const input = {
      task: definition.task_id, public_input: fixture.input, expected: fixture.expected,
      target: parent ? "引用已验证的父流程，并用其 verification 输出调用摘要 Skill。" : "运行旧程序与一次归档候选，复核其输出。",
      target_id: flowId, target_name: name, native_skills: availableSkills,
      contract: {
        top_level: "id, name, title, type='flow', params, results, nodes, routes",
        node: "id, type='flow', reference(精确的原生 Skill ID), params, results, 可选 title",
        route: "source, target, condition='true'；只允许单链 start → 全部节点 → end",
        signature: '数组，每项用 {"name":"参数名","type":"String","notnull":true}。节点签名和原生 Skill 保持一致。',
        params: ["structure", "expected", "experience"],
        results: ["baselineReceipt", "candidateReceipt", "verification", ...(parent ? ["summary"] : [])],
        dataflow: "当前节点每项输入名须来自流程入参或其前置节点的输出名。同一 Skill 最多一次。不增加其他字段。",
      },
      ...(useTemplates ? { signature_template: signatureTemplate } : {}),
      ...(mode === "guided" ? { human_flow_example: catalog.humanExample, human_rules: structureRules } : {}),
      ...(mode === "concise" ? { human_rules: structureRules } : {}),
      ...(prospective ? { statement: definition.statement } : {}),
      ...(profile ? { task_constraints: profile.constraintSummary, constraint_tags: profile.constraintTags,
        observed_failure_tags: profile.failureTags } : {}),
      ...(diverse ? { observed_baseline: baselineAlreadyCorrect ? "当前输入上旧程序已给出期望输出，仍需验证候选。" : "当前输入上已观察到旧程序输出与期望不同。" } : {}),
      ...(structure ? { retrieved_structure: {
        skill_order: structure.skillOrder,
        scope: "经原生引擎验证的旧题节点顺序，可按当前约束采用或调整。用当前目录的签名构造完整图。",
      } } : {}),
      ...(parent ? { required_parent: parent, recursive_rule: "第一节点必须引用该父流程，第二节点必须用原生摘要 Skill。" } : {}),
      ...(suite ? { suite_rule: "同一外层流程会分别在反例和回归输入上执行，复用相同父流程与复核签名。" } : {}),
    };
    const proposal = await askModel(input);
    const context = { caseNumber: number, task: definition.task_id, mode, model: proposal.model,
      usage: proposal.usage, attempts: proposal.attempt, catalogIds,
      ...(useTemplates ? { signatureTemplate } : {}),
      ...(mode === "guided" ? { humanExample: catalog.humanExample } : {}),
      ...(humanStudy ? { study: "human_structure", probe: probe ?? "anchor" } : {}),
      ...(prospective ? { study: "prospective_structure" } : {}),
      ...(profile ? { transferProfile: profile } : {}),
      ...(retrieval ? { retrieval } : {}),
      ...(randomControl ? { randomControl } : {}),
      ...(diverse ? { library: "diverse", probe: probe ?? "anchor" } : {}),
      ...(parent ? { parent } : {}) };
    let generated: unknown;
    let native: NativeRun;
    let failureStage: "proposal" | "engine" = "proposal";
    try {
      generated = JSON.parse(proposal.content.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""));
      if (typeof generated !== "object" || generated === null || Array.isArray(generated)) {
        throw new Error("模型返回的不是 Flow JSON 对象");
      }
      failureStage = "engine";
      native = await backendJson("/api/week5-engine/run", {
        caseNumber: number, mode: recursive ? "recursive" : guided ? "guided" : useTemplates ? "baseline" : mode,
        flowId, flow: generated, parent, ...(suite ? { suite: true } : {}), ...(probe ? { probe } : {}),
        ...(checkApplicability ? { checkApplicability } : {}),
        ...(reuseBaseline ? { reuseBaseline } : {}),
      });
      if (native.flowId !== flowId || typeof native.verification?.passed !== "boolean" || (suite && native.suite?.length !== 2)) {
        throw new Error("引擎未返回生成流程的复核结果");
      }
    } catch (error) {
      return Response.json({ ...context, status: "rejected", proposal: proposal.content,
        ...(useTemplates ? { failureStage } : {}),
        reason: error instanceof Error ? error.message : "编排校验或执行失败", elapsedMs: Date.now() - started });
    }
    const steps = native.order.map(reference => reference.split("/").at(-1) ?? reference);
    return Response.json({ ...context, status: native.verification.passed ? "passed" : "failed",
      proposal: proposal.content, flow: native.flow, flowId, registered: true, plan: { steps },
      before: native.baselineReceipt, after: native.candidateReceipt,
      expected: native.verification.expected, passed: native.verification.passed, summary: native.summary,
      ...(native.suite ? { suite: native.suite } : {}),
      ...(native.applicability ? { applicability: native.applicability } : {}),
      trace: [
        { step: "baselineReceipt", detail: native.baselineReceipt.output, invocation: native.baselineReceipt.invocation },
        { step: "candidateReceipt", detail: native.candidateReceipt.output, invocation: native.candidateReceipt.invocation },
        { step: "verification", detail: native.verification.passed ? "公开复核通过" : "公开复核失败" },
      ],
      elapsedMs: Date.now() - started });
  } catch (error) {
    const message = error instanceof Error ? error.message : "运行失败";
    return Response.json({ error: message }, { status: 502 });
  }
}
