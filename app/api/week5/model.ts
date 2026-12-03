async function readModelResponse(response: Response) {
  if (!response.headers.get("content-type")?.includes("text/event-stream")) {
    const completion = await response.json();
    return { content: completion.choices?.[0]?.message?.content, usage: completion.usage ?? null };
  }
  if (!response.body) throw new Error("模型服务未返回数据流");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let content = "";
  let usage: unknown = null;
  try {
    const consume = (line: string) => {
      if (!line.startsWith("data:")) return false;
      const data = line.slice(5).trim();
      if (!data) return false;
      if (data === "[DONE]") return true;
      const chunk = JSON.parse(data);
      if (chunk.error) throw new Error("模型服务在生成过程中报错");
      content += chunk.choices?.[0]?.delta?.content ?? "";
      usage = chunk.usage ?? usage;
      return false;
    };
    for (;;) {
      const next = await reader.read();
      if (next.done) {
        consume(pending);
        return { content, usage };
      }
      pending += next.value;
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (consume(line)) return { content, usage };
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export async function askModel(input: object, options: { system?: string; maxTokens?: number } = {}) {
  const endpoint = process.env.WEEK5_LLM_URL;
  const model = process.env.WEEK5_LLM_MODEL;
  const key = process.env.WEEK5_LLM_KEY;
  if (!endpoint || !model) throw new Error("请先在服务端设置 WEEK5_LLM_URL 和 WEEK5_LLM_MODEL");
  const disableThinking = process.env.WEEK5_LLM_THINKING === "off";
  let lastError = "模型服务连接失败或超时";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    let received;
    try {
      const response = await fetch(endpoint, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(180000),
        headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
        body: JSON.stringify({
          model, temperature: 0, max_tokens: options.maxTokens ?? 3000, stream: true,
          ...(disableThinking ? { enable_thinking: false } : {}),
          messages: [
            { role: "system", content: options.system ?? "你是 RSI-Flow 流程编排器。根据任务及真实 Skill 签名直接返回一个完整的 Flow JSON 对象，且仅返回 JSON。" },
            { role: "user", content: JSON.stringify(input) },
          ],
        }),
      });
      if (!response.ok) {
        lastError = `模型服务返回 HTTP ${response.status}`;
        if (response.status !== 429 && response.status < 500) break;
        continue;
      }
      received = await readModelResponse(response);
    } catch {
      lastError = "模型服务连接失败、响应中断或超时";
      continue;
    }
    if (typeof received.content === "string" && received.content.trim()) {
      return { model, content: received.content.trim(), usage: received.usage, attempt };
    }
    lastError = "模型响应未包含流程 JSON";
  }
  throw new Error(lastError);
}
