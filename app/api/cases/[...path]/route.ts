import type { NextRequest } from "next/server";
export const dynamic = "force-dynamic";

async function forward(request: NextRequest, method: "GET" | "POST") {
  const path = request.nextUrl.pathname;
  if (!/^\/api\/cases\/(?:[1-9]|10)(?:\/run)?$/.test(path))
    return Response.json({error: "案例编号无效"}, {status: 404});
  try {
    const endpoint = process.env.CASE_BACKEND_URL ?? "http://127.0.0.1:39915";
    const number = Number(path.split("/")[3]);
    const response = method === "POST"
      ? await fetch(endpoint + "/api/engine/flow", {method: "POST", cache: "no-store",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({
            flowId: `@com.horsecoder.common.whuTalent.dataTesting.core/FLOW_CASE_${number}`,
            params: {structure: JSON.stringify({caseNumber: number})},
          })})
      : await fetch(endpoint + path, {cache: "no-store"});
    if (method === "POST" && response.ok) {
      const envelope = await response.json();
      if (envelope.result !== true || !envelope.data?.value?.result)
        return Response.json({error: envelope.message ?? "原生流程未返回结果"}, {status: 502});
      return Response.json(JSON.parse(envelope.data.value.result));
    }
    return new Response(await response.text(), {status: response.status,
      headers: {"Content-Type": "application/json; charset=utf-8"}});
  } catch {
    return Response.json({error: "后端不可达，请先在 rsi-data-spring-boot 运行 python start-cases.py"}, {status: 503});
  }
}
export function GET(request: NextRequest) {return forward(request, "GET");}
export function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host"))
    return Response.json({error: "来源无效"}, {status: 403});
  return forward(request, "POST");
}
