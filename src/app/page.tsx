"use client";

import { useChat } from "@ai-sdk/react";
import { useRef, useEffect, useState, type FormEvent } from "react";
import { Send, Bot, User, Loader2 } from "lucide-react";
import type { UIMessage } from "ai";

function getMessageText(message: UIMessage): string {
  return message.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("");
}

export default function ChatPage() {
  const { messages, sendMessage, status, error } = useChat();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const isLoading = status === "submitted" || status === "streaming";

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isLoading) return;
    setInput("");
    sendMessage({ text });
  }

  return (
    <div className="flex flex-col h-screen bg-gray-950 text-gray-100">
      <header className="flex items-center gap-3 px-6 py-4 border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-indigo-600">
          <Bot className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-semibold tracking-tight">
            LLM Observability Chat
          </h1>
          <p className="text-xs text-gray-400">
            Instrumented with Datadog via OpenTelemetry
          </p>
        </div>
      </header>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-6 space-y-4"
      >
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center gap-4">
            <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-800 border border-gray-700">
              <Bot className="w-8 h-8 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-medium text-gray-200">
                Start a conversation
              </h2>
              <p className="text-sm text-gray-500 mt-1 max-w-md">
                Send a message below. All LLM interactions are traced end-to-end
                with OpenTelemetry and forwarded to Datadog LLM Observability.
              </p>
            </div>
          </div>
        )}

        {messages.map((message) => {
          const text = getMessageText(message);
          if (!text) return null;

          return (
            <div
              key={message.id}
              className={`flex gap-3 max-w-2xl mx-auto w-full ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.role === "assistant" && (
                <div className="flex-shrink-0 flex items-start pt-1">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30">
                    <Bot className="w-4 h-4 text-indigo-400" />
                  </div>
                </div>
              )}

              <div
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed max-w-[80%] ${
                  message.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-800 text-gray-200 border border-gray-700"
                }`}
              >
                <p className="whitespace-pre-wrap">{text}</p>
              </div>

              {message.role === "user" && (
                <div className="flex-shrink-0 flex items-start pt-1">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-gray-700 border border-gray-600">
                    <User className="w-4 h-4 text-gray-300" />
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {isLoading &&
          messages.length > 0 &&
          messages[messages.length - 1].role === "user" && (
            <div className="flex gap-3 max-w-2xl mx-auto w-full justify-start">
              <div className="flex-shrink-0 flex items-start pt-1">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30">
                  <Bot className="w-4 h-4 text-indigo-400" />
                </div>
              </div>
              <div className="bg-gray-800 border border-gray-700 rounded-2xl px-4 py-3">
                <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
              </div>
            </div>
          )}

        {error && (
          <div className="max-w-2xl mx-auto w-full">
            <div className="rounded-xl bg-red-900/30 border border-red-800/50 px-4 py-3 text-sm text-red-300">
              Something went wrong. Make sure your{" "}
              <code className="bg-red-900/40 px-1.5 py-0.5 rounded text-xs">
                OPENAI_API_KEY
              </code>{" "}
              is configured.
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-gray-800 bg-gray-900/80 backdrop-blur-sm p-4">
        <form
          onSubmit={onSubmit}
          className="flex gap-3 max-w-2xl mx-auto w-full"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message…"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm text-gray-100 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow"
            disabled={isLoading}
            autoFocus
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="flex items-center justify-center w-11 h-11 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
