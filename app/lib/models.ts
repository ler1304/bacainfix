// Filter model chat yang didukung Bacain. Dipakai bersama oleh
// /api/ai/models (daftar untuk UI) dan /api/ai/chat (validasi permintaan).

export const DEFAULT_CHAT_MODEL = "gpt-4o-mini";

// Bukan model chat, atau tidak tersedia di endpoint chat/completions yang dipakai backend
// (varian -pro, codex, live), atau varian khusus domain.
const NON_CHAT = /instruct|realtime|audio|transcribe|tts|search|image|moderation|embedding|vision|clip|codex|-pro|live|healthcare/;
// Snapshot bertanggal (mis. gpt-4o-2024-08-06) disembunyikan; alias tanpa tanggal sudah cukup.
const DATED_SNAPSHOT = /-\d{4}-\d{2}-\d{2}$|-\d{3,4}$/;

export function isSupportedChatModel(model: string): boolean {
  if (NON_CHAT.test(model) || DATED_SNAPSHOT.test(model)) return false;
  if (model.startsWith("gpt-3.5")) return false;
  return model.startsWith("gpt-") || model.startsWith("gemini-");
}
