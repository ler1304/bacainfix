"use client";

import { useState } from "react";
import { askAI } from "../../services/api";
import type { ChatMessage } from "../../types";

type Options = {
  model: string;
  scope: "global" | "single";
  bookId?: number;
  chatStyle?: string;
};

/** State percakapan RAG yang dipakai bersama oleh drawer, /tanya, dan panel baca. */
export function useRagChat({ model, scope, bookId, chatStyle }: Options) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pending, setPending] = useState(false);

  const send = async (text: string) => {
    const query = text.trim();
    if (!query || pending) return;

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), sender: "user", text: query, timestamp: new Date().toISOString(), bookId },
    ]);
    setPending(true);

    try {
      const res = await askAI({
        query,
        selectedModel: model,
        sourceScope: scope,
        bookId: scope === "single" ? bookId : undefined,
        chatStyle: chatStyle || undefined,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: "ai",
          text: res.answer,
          timestamp: new Date().toISOString(),
          bookId,
          model,
          sources: res.sources,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          sender: "ai",
          text: err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.",
          timestamp: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setPending(false);
    }
  };

  return { messages, pending, send, clear: () => setMessages([]) };
}
