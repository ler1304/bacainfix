"use client";

import { forwardRef, useState, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";

type Props = {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

/** Textarea yang tumbuh mengikuti isi. Enter mengirim, Shift+Enter baris baru. */
export const ChatInput = forwardRef<HTMLTextAreaElement, Props>(function ChatInput(
  { onSend, disabled = false, placeholder = "Tulis pertanyaan Anda" },
  ref
) {
  const [value, setValue] = useState("");

  const submit = () => {
    if (!value.trim() || disabled) return;
    onSend(value);
    setValue("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex items-end gap-2 rounded-lg border border-border bg-surface p-2 transition-colors focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-accent"
    >
      <label className="sr-only" htmlFor="chat-input">
        Pertanyaan
      </label>
      <textarea
        id="chat-input"
        ref={ref}
        rows={1}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
        }}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="max-h-[200px] min-h-[36px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none"
      />
      <button
        type="submit"
        disabled={disabled || !value.trim()}
        aria-label="Kirim"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
      >
        <ArrowUp size={18} aria-hidden />
      </button>
    </form>
  );
});
