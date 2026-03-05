import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = await req.json();

  const result = streamText({
    model: openai("gpt-4o-mini"),
    system:
      "You are a helpful, friendly assistant. Keep responses concise and clear.",
    messages,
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
}
