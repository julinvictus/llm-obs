import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { openai } from "@ai-sdk/openai";
import { after } from "next/server";
import { sendLLMObsSpan } from "@/lib/llm-obs";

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
    const startTimeMs = Date.now();

    const result = streamText({
      model: openai.chat(MODEL_ID),
      system: SYSTEM_PROMPT,
      messages: modelMessages,
    });

    after(async () => {
      try {
        const [text, usage] = await Promise.all([result.text, result.usage]);
        const durationMs = Date.now() - startTimeMs;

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

        await sendLLMObsSpan({
          name: "chat",
          modelName: MODEL_ID,
          modelProvider: "openai",
          input: inputMessages,
          output: text,
          durationMs,
          startTimeMs,
          usage: usage
            ? {
                promptTokens: usage.inputTokens ?? 0,
                completionTokens: usage.outputTokens ?? 0,
                totalTokens: usage.totalTokens ?? 0,
              }
            : undefined,
        });
      } catch (err) {
        console.error("[llm-obs] after() failed:", err);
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
