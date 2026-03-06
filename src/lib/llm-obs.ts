import { trace, SpanKind, SpanStatusCode, type Span } from "@opentelemetry/api";

/**
 * OTel GenAI span helpers following the exact format from:
 * https://docs.datadoghq.com/llm_observability/instrumentation/otel_instrumentation/
 *
 * - Attributes: gen_ai.provider.name, gen_ai.request.model, gen_ai.operation.name
 * - Events: gen_ai.client.inference.operation.details with gen_ai.input.messages / gen_ai.output.messages
 * - Messages use the "parts" format: [{ role, parts: [{ type: "text", content }] }]
 */

const tracer = trace.getTracer("frameio-llm-poc");

export interface GenAIMessage {
  role: string;
  content: string;
}

export interface StartGenAISpanOptions {
  model: string;
  provider?: string;
  operationName?: string;
}

export interface EndGenAISpanOptions {
  inputMessages: GenAIMessage[];
  outputText: string;
  model: string;
  inputTokens?: number;
  outputTokens?: number;
  finishReason?: string;
  error?: Error;
}

export function startGenAISpan(opts: StartGenAISpanOptions): Span {
  const operation = opts.operationName ?? "chat";

  return tracer.startSpan(`${operation} ${opts.model}`, {
    kind: SpanKind.CLIENT,
    attributes: {
      "gen_ai.provider.name": opts.provider ?? "openai",
      "gen_ai.request.model": opts.model,
      "gen_ai.operation.name": operation,
    },
  });
}

export function endGenAISpan(span: Span, opts: EndGenAISpanOptions) {
  // Input messages event — documented "parts" format
  const inputParts = opts.inputMessages.map((m) => ({
    role: m.role,
    parts: [{ type: "text", content: m.content }],
  }));

  span.addEvent("gen_ai.client.inference.operation.details", {
    "gen_ai.input.messages": JSON.stringify(inputParts),
  });

  // Output messages event — documented "parts" format
  const outputParts = [
    {
      role: "assistant",
      parts: [{ type: "text", content: opts.outputText }],
      finish_reason: opts.finishReason ?? "stop",
    },
  ];

  span.addEvent("gen_ai.client.inference.operation.details", {
    "gen_ai.output.messages": JSON.stringify(outputParts),
  });

  // Response attributes
  span.setAttribute("gen_ai.response.model", opts.model);
  span.setAttribute("gen_ai.response.finish_reasons", [
    opts.finishReason ?? "stop",
  ]);

  // Token usage
  if (opts.inputTokens != null) {
    span.setAttribute("gen_ai.usage.input_tokens", opts.inputTokens);
  }
  if (opts.outputTokens != null) {
    span.setAttribute("gen_ai.usage.output_tokens", opts.outputTokens);
  }

  // Status
  if (opts.error) {
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: opts.error.message,
    });
    span.setAttribute("error.type", opts.error.name);
    span.recordException(opts.error);
  } else {
    span.setStatus({ code: SpanStatusCode.OK });
  }

  span.end();
}
