"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, MessageSquare, X } from "lucide-react";
import { ChatMessageList } from "./chat/ChatMessageList";
import { ChatInput } from "./chat/ChatInput";
import { useRagChat } from "./chat/useRagChat";
import { loginHref, useSession } from "../lib/session";
import { DEFAULT_CHAT_MODEL } from "../lib/models";

// Tombol AI melayang hanya tampil di Beranda dan Katalog.
const SHOW_ON = ["/", "/katalog"];

export function AiDrawer() {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const chat = useRagChat({ model: DEFAULT_CHAT_MODEL, scope: "global" });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (!SHOW_ON.includes(pathname)) return null;

  const onTrigger = () => {
    if (!session) {
      router.push(loginHref(pathname));
      return;
    }
    setOpen(true);
  };

  return (
    <>
      {!open && (
        <button
          ref={triggerRef}
          type="button"
          onClick={onTrigger}
          aria-label="Tanya AI"
          className="fixed bottom-5 right-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover cursor-pointer"
        >
          <MessageSquare size={20} aria-hidden />
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-background/70 animate-fadeIn" onClick={() => setOpen(false)} aria-hidden />
          <aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-drawer-title"
            className="absolute inset-y-0 right-0 flex w-full flex-col border-l border-border bg-surface animate-slideLeft sm:w-[400px]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
              <div>
                <h2 id="ai-drawer-title" className="text-sm font-medium text-foreground">
                  Tanya AI
                </h2>
                <p className="text-xs text-muted">Cakupan: semua buku di koleksi</p>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  href="/tanya"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-accent hover:bg-surface-muted"
                >
                  Buka di Tanya AI
                  <ArrowUpRight size={14} aria-hidden />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-5">
              {chat.messages.length === 0 && !chat.pending ? (
                <p className="text-sm text-muted">
                  Ajukan pertanyaan tentang isi buku di koleksi. Jawaban disusun dari potongan teks buku yang paling relevan.
                </p>
              ) : (
                <ChatMessageList messages={chat.messages} pending={chat.pending} />
              )}
            </div>

            <div className="border-t border-border p-3">
              <ChatInput ref={inputRef} onSend={chat.send} disabled={chat.pending} />
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
