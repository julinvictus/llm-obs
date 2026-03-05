import { streamText, type UIMessage, convertToModelMessages } from "ai";
import { openai } from "@ai-sdk/openai";

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const modelMessages = await convertToModelMessages(messages);

  const result = streamText({
    model: openai("gpt-4o-mini"),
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
}
