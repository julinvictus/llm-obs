import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { openai } from "@ai-sdk/openai";
import { after } from "next/server";
import { startGenAISpan, endGenAISpan } from "@/lib/llm-obs";

const SYSTEM_PROMPT =
  "You are a helpful, friendly assistant. Keep responses concise and clear.";
const MODEL_ID = "gpt-4o-mini";

export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const messages: UIMessage[] = body.messages;

    if (!messages || !Array.isArray(messages)) {
      return Response.json(
        { error: "Invalid request: messages array is required" },
        { status: 400 }
      );
    }

    const sanitized = messages.map((msg) => ({
      ...msg,
      parts: (msg.parts ?? []).filter(
        (p) =>
          p.type !== "step-start" &&
          p.type !== "source-url" &&
          p.type !== "source-document"
      ),
    }));

    const modelMessages = await convertToModelMessages(sanitized);
    const span = startGenAISpan({ model: MODEL_ID });

    const result = streamText({
      model: openai.chat(MODEL_ID),
      system: SYSTEM_PROMPT,
      messages: modelMessages,
    });

    after(async () => {
      try {
        const [text, usage, finishReason] = await Promise.all([
          result.text,
          result.usage,
          result.finishReason,
        ]);

        const inputMessages = [
          { role: "system", content: SYSTEM_PROMPT },
          ...modelMessages.map((m) => ({
            role: String(m.role),
            content:
              typeof m.content === "string"
                ? m.content
                : JSON.stringify(m.content),
          })),
        ];

        endGenAISpan(span, {
          inputMessages,
          outputText: text,
          model: MODEL_ID,
          inputTokens: usage?.inputTokens ?? undefined,
          outputTokens: usage?.outputTokens ?? undefined,
          finishReason: finishReason ?? undefined,
        });
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        endGenAISpan(span, {
          inputMessages: [],
          outputText: "",
          model: MODEL_ID,
          error,
        });
      }
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("[chat] Error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return Response.json({ error: message }, { status: 500 });
  }
}
