import { trace, SpanKind, SpanStatusCode, type Span } from "@opentelemetry/api";

/**
 * OpenTelemetry GenAI Semantic Conventions (v1.37+) helper.
 *
 * Creates spans with gen_ai.* attributes that Datadog automatically
 * maps into LLM Observability when received via OTLP.
 *
 * Spec: https://opentelemetry.io/docs/specs/semconv/gen-ai/
 * Datadog: https://www.datadoghq.com/blog/llm-otel-semantic-convention/
 */

const tracer = trace.getTracer("frameio-llm-poc");

export interface GenAIMessage {
  role: string;
  content: string;
}

export interface StartGenAISpanOptions {
  model: string;
  operationName?: string;
  system?: string;
  temperature?: number;
  maxTokens?: number;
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
      "gen_ai.system": opts.system ?? "openai",
      "gen_ai.request.model": opts.model,
      "gen_ai.operation.name": operation,
      ...(opts.temperature != null && {
        "gen_ai.request.temperature": opts.temperature,
      }),
      ...(opts.maxTokens != null && {
        "gen_ai.request.max_tokens": opts.maxTokens,
      }),
    },
  });
}

export function endGenAISpan(span: Span, opts: EndGenAISpanOptions) {
  for (const msg of opts.inputMessages) {
    const eventName =
      msg.role === "system"
        ? "gen_ai.system.message"
        : msg.role === "user"
          ? "gen_ai.user.message"
          : "gen_ai.assistant.message";

    span.addEvent(eventName, { content: msg.content });
  }

  span.addEvent("gen_ai.choice", {
    index: 0,
    "finish_reason": opts.finishReason ?? "stop",
    "message.role": "assistant",
    "message.content": opts.outputText,
  });

  span.setAttribute("gen_ai.response.model", opts.model);

  if (opts.inputTokens != null) {
    span.setAttribute("gen_ai.usage.input_tokens", opts.inputTokens);
  }
  if (opts.outputTokens != null) {
    span.setAttribute("gen_ai.usage.output_tokens", opts.outputTokens);
  }

  if (opts.error) {
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: opts.error.message,
    });
    span.recordException(opts.error);
  } else {
    span.setStatus({ code: SpanStatusCode.OK });
  }

  span.end();
}
