"use client";

import { useEffect, useRef } from "react";
import Markdown from "react-markdown";
import { AlertCircle, Sparkles } from "lucide-react";
import type { ChatMessage } from "../../types";
import { SourceList } from "./SourceList";

function AiAvatar() {
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent" aria-hidden>
      <Sparkles size={14} />
    </span>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-3">
      <AiAvatar />
      <div className="flex items-center gap-1 py-2" role="status" aria-label="AI sedang menyusun jawaban">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
      </div>
    </div>
  );
}

export function ChatMessageList({ messages, pending }: { messages: ChatMessage[]; pending: boolean }) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, pending]);

  return (
    <div className="space-y-6" aria-live="polite">
      {messages.map((msg) =>
        msg.sender === "user" ? (
          <div key={msg.id} className="flex justify-end">
            <p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-surface-muted px-4 py-2.5 text-sm text-foreground">
              {msg.text}
            </p>
          </div>
        ) : msg.error ? (
          <p key={msg.id} role="alert" className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger">
            <AlertCircle size={16} aria-hidden className="mt-0.5 shrink-0" />
            {msg.text}
          </p>
        ) : (
          <div key={msg.id} className="flex gap-3 text-sm text-foreground">
            <AiAvatar />
            <div className="min-w-0 flex-1 pt-0.5">
              {/* react-markdown tidak merender HTML mentah secara default. */}
              <div className="chat-markdown">
                <Markdown>{msg.text}</Markdown>
              </div>
              {msg.model && <p className="mt-2 text-xs text-muted">Dijawab oleh {msg.model}</p>}
              {msg.sources && <SourceList sources={msg.sources} />}
            </div>
          </div>
        )
      )}
      {pending && <TypingIndicator />}
      <div ref={endRef} />
    </div>
  );
}
