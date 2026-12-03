const service = () => process.env.CASE_BACKEND_URL ?? "http://127.0.0.1:39915";

export const dynamic = "force-dynamic";

async function engine(path: string, body?: object) {
  try {
    const response = await fetch(service() + "/api/canvas-engine" + path, {
      cache: "no-store", signal: AbortSignal.timeout(35000),
      ...(body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
    const data = await response.json();
    if (!response.ok || data.result === false) {
      return Response.json({ error: data.message ?? data.error ?? `引擎返回 HTTP ${response.status}` },
        { status: response.status < 500 ? response.status : 502 });
    }
    return Response.json(data);
  } catch {
    return Response.json({ error: "课程后端不可达，请先启动 start-cases.py" }, { status: 503 });
  }
}

export async function GET() {
  return engine("/catalog");
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"))) {
    return Response.json({ error: "仅接受同源请求" }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return Response.json({ error: "请求必须为 JSON" }, { status: 415 });
  }
  let body: { caseNumber?: number; flow?: { id?: string; nodes?: unknown[]; routes?: unknown[] } } | null;
  try { body = await request.json(); } catch { return Response.json({ error: "流程 JSON 无效" }, { status: 400 }); }
  const number = body?.caseNumber;
  const flow = body?.flow;
  if (typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > 10 ||
      typeof flow?.id !== "string" || !Array.isArray(flow.nodes) || !Array.isArray(flow.routes)) {
    return Response.json({ error: "请发送案例编号和包含节点与连线的流程" }, { status: 400 });
  }
  return engine("/run", { caseNumber: number, flowId: flow.id, flow });
}
