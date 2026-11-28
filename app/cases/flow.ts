import {load, register, run} from "@horsecoder/flow";

let registered = false;
const loaded = new Set<string>();

export async function runFrontendCase(config: {id: string; case_id: number}) {
  if (!registered) {
    register("@week4.cases/VALIDATE", ({caseNumber}: {caseNumber: number}) => {
      if (!Number.isInteger(caseNumber) || caseNumber < 1 || caseNumber > 10)
        throw new Error("案例编号必须为 1 到 10");
      return {caseNumber};
    });
    register("@week4.cases/CALL_BACKEND", async ({caseNumber}: {caseNumber: number}) => {
      const response = await fetch(`/api/cases/${caseNumber}/run`, {method: "POST"});
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? result.message ?? "后端流程执行失败");
      if (result.case_id !== caseNumber || result.backend_node !== "FLOW_CODE_RUN") {
        throw new Error("返回结果与课程后端案例不匹配");
      }
      return {result};
    });
    register("@week4.cases/VERIFY", ({result}: {result: {case_id: number; passed: boolean}}) => {
      if (!result || result.passed !== true) throw new Error("本条案例修订后未通过公开复核");
      return {result};
    });
    registered = true;
  }
  if (!loaded.has(config.id)) {
    load(config.id, config as unknown as JSON);
    loaded.add(config.id);
  }
  const output = await run(config.id, {caseNumber: config.case_id});
  return {...output.result, frontend_flow_id: config.id};
}
