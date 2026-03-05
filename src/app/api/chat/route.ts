import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { openai } from "@ai-sdk/openai";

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

    const result = streamText({
      model: openai.chat("gpt-4o-mini"),
      system:
        "You are a helpful, friendly assistant. Keep responses concise and clear.",
      messages: modelMessages,
      experimental_telemetry: {
        isEnabled: true,
        functionId: "frameio-llm-chat",
        recordInputs: true,
        recordOutputs: true,
        metadata: {
          app: "frameio-llm-poc",
        },
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error("[chat] Error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return Response.json({ error: message }, { status: 500 });
  }
}
