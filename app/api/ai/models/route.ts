// ============================================================
// API Route: GET /api/ai/models
// Hanya mengembalikan model dari provider yang API key-nya terisi di env.
// ============================================================

import { NextResponse } from "next/server";
import { DEFAULT_CHAT_MODEL, isSupportedChatModel } from "../../../lib/models";

type ModelOption = { id: string; name: string; provider: "openai" | "google" };

const hasKey = (key: string | undefined, placeholder: string) => !!key && key !== placeholder;

const OPENAI_NAMES: Record<string, string> = {
  "gpt-4o-mini": "GPT-4o mini",
  "gpt-4o": "GPT-4o",
  "gpt-4-turbo": "GPT-4 Turbo",
};
const OPENAI_FALLBACK = ["gpt-4o-mini", "gpt-4o"];

async function openaiModels(apiKey: string): Promise<ModelOption[]> {
  let ids = OPENAI_FALLBACK;
  try {
    const res = await fetch("https://api.openai.com/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (res.ok) {
      const json = await res.json();
      const listed = (json.data as { id: string }[]).map((m) => m.id).filter(isSupportedChatModel);
      if (listed.length > 0) ids = listed;
    }
  } catch (err) {
    console.error("Failed to fetch models from OpenAI API:", err);
  }
  return ids.map((id) => ({ id, name: OPENAI_NAMES[id] ?? id, provider: "openai" }));
}

async function geminiModels(apiKey: string): Promise<ModelOption[]> {
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    if (!res.ok) return [];
    const json = await res.json();
    return (json.models as { name: string; displayName?: string }[])
      .map((m) => ({ id: m.name.replace("models/", ""), name: m.displayName ?? m.name }))
      .filter((m) => isSupportedChatModel(m.id))
      .map((m) => ({ ...m, provider: "google" as const }));
  } catch (err) {
    console.error("Failed to fetch models from Gemini API:", err);
    return [];
  }
}

export async function GET() {
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  const [openai, google] = await Promise.all([
    hasKey(openaiKey, "your-openai-api-key-here") ? openaiModels(openaiKey!) : [],
    hasKey(geminiKey, "your-gemini-api-key-here") ? geminiModels(geminiKey!) : [],
  ]);

  // Model default di urutan pertama, sisanya urut nama.
  const models = [...openai, ...google].sort(
    (a, b) =>
      Number(b.id === DEFAULT_CHAT_MODEL) - Number(a.id === DEFAULT_CHAT_MODEL) ||
      a.id.localeCompare(b.id, "en", { numeric: true })
  );

  return NextResponse.json({ success: true, data: models });
}
