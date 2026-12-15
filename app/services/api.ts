// ============================================================
// Bacain — API Service Layer
// ============================================================
// Satu pintu antara frontend dan route API Next.js di /api.
// ============================================================

import type {
  Book,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  AIChatRequest,
  AIChatResponse,
} from "../types";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "/api";


// =============================================================
// AUTH SERVICE
// =============================================================

export async function login(req: LoginRequest): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to login");
  }

  return result.data;
}

export async function register(req: RegisterRequest): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });

  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Registrasi gagal");
  }

  return result.data;
}

// =============================================================
// BOOK SERVICE
// =============================================================

export async function getBooks(kategori?: string): Promise<Book[]> {
  let url = `${API_BASE_URL}/books`;
  if (kategori && kategori !== "Semua") {
    url += `?kategori=${encodeURIComponent(kategori)}`;
  }
  const response = await fetch(url, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to fetch books");
  }
  return result.data;
}

export async function getBookById(id: number, role?: string): Promise<Book | null> {
  const url = role
    ? `${API_BASE_URL}/books?id=${id}&role=${encodeURIComponent(role)}`
    : `${API_BASE_URL}/books?id=${id}`;
  const response = await fetch(url, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok || !result.success) {
    return null;
  }
  return result.data;
}

export async function getPopularBooks(limit = 4): Promise<Book[]> {
  const response = await fetch(`${API_BASE_URL}/books`, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok || !result.success) {
    return [];
  }
  return result.data.slice(0, limit);
}

// =============================================================
// AI / CHAT SERVICE
// =============================================================

export async function askAI(req: AIChatRequest): Promise<AIChatResponse> {
  const userId = req.userId || (typeof window !== "undefined" ? localStorage.getItem("userId") : undefined);
  const response = await fetch(`${API_BASE_URL}/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...req, userId }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to query AI");
  }
  return result.data;
}

// =============================================================
// DOWNLOAD SERVICE
// =============================================================

/** Catat event unduhan lalu kembalikan URL unduh (server memeriksa login). */
export async function initiateDownload(bookId: number, userId: string): Promise<{ url: string }> {
  if (userId) await logEvent({ userId, eventType: "book_download", bookId });
  return { url: `${API_BASE_URL}/books/download?bookId=${bookId}&userId=${encodeURIComponent(userId)}` };
}

// =============================================================
// TELEMETRY / LOGGING SERVICE
// =============================================================

export async function logEvent(event: any): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(event),
    });
    if (!response.ok) {
      const errRes = await response.json();
      console.error("Failed to log event:", errRes.message);
    }
  } catch (err) {
    console.error("Failed to post log event:", err);
  }
}

export async function trackReading(userId: string, bookId: number): Promise<void> {
  let finalUserId = userId;
  if (!userId || !userId.includes("-")) {
    if (typeof window !== "undefined") {
      finalUserId = localStorage.getItem("userId") || "";
    }
  }
  if (!finalUserId) return;

  await logEvent({
    userId: finalUserId,
    eventType: "book_read",
    bookId,
  });
}

export async function getModelMonitoringStats(): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/admin/monitoring`, {
    method: "GET",
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to fetch model monitoring stats");
  }
  return result.data;
}

export async function getAvailableModels(): Promise<any[]> {
  const response = await fetch(`${API_BASE_URL}/ai/models`, {
    method: "GET",
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to fetch available models");
  }
  return result.data;
}

// =============================================================
// TOAST (notifikasi kecil di pojok kanan bawah)
// =============================================================
// Signature lama dipertahankan supaya pemanggil tidak perlu diubah.
// Teks dimasukkan lewat textContent (bukan innerHTML) agar aman dari XSS.

type ToastType = "info" | "warning" | "success" | "error";

const TOAST_ICONS: Record<ToastType | "loading", string> = {
  success: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  error: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  warning: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  loading: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
};

const TOAST_ICON_COLOR: Record<ToastType | "loading", string> = {
  success: "text-accent",
  error: "text-danger",
  warning: "text-warning",
  info: "text-muted",
  loading: "text-muted animate-spin",
};

function toastRegion(): HTMLElement {
  let region = document.getElementById("bacain-toasts");
  if (!region) {
    region = document.createElement("div");
    region.id = "bacain-toasts";
    region.className =
      "pointer-events-none fixed bottom-4 right-4 left-4 sm:left-auto z-[100] flex flex-col items-stretch sm:items-end gap-2";
    document.body.appendChild(region);
  }
  return region;
}

function showToast(kind: ToastType | "loading", title: string, message: string): () => void {
  if (typeof document === "undefined") return () => {};

  const toast = document.createElement("div");
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.className =
    "pointer-events-auto flex w-full sm:w-[360px] items-start gap-3 rounded-lg border border-border bg-surface p-3 pr-4 text-foreground shadow-sm animate-toastIn";

  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("width", "18");
  icon.setAttribute("height", "18");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "2");
  icon.setAttribute("stroke-linecap", "round");
  icon.setAttribute("stroke-linejoin", "round");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("class", `mt-0.5 shrink-0 ${TOAST_ICON_COLOR[kind]}`);
  icon.innerHTML = TOAST_ICONS[kind]; // markup ikon statis, bukan data pengguna

  const body = document.createElement("div");
  body.className = "min-w-0 space-y-0.5";
  const titleEl = document.createElement("p");
  titleEl.className = "text-sm font-medium";
  titleEl.textContent = title;
  const msgEl = document.createElement("p");
  msgEl.className = "text-sm text-muted";
  msgEl.textContent = message;
  body.append(titleEl, msgEl);

  toast.append(icon, body);
  toastRegion().appendChild(toast);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    toast.style.transition = "opacity 150ms";
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 150);
  };
  if (kind !== "loading") setTimeout(close, 4000);
  return close;
}

export function showNotificationPopup(title: string, message: string, type: ToastType = "info") {
  showToast(type, title, message);
}

/** Toast yang bertahan sampai fungsi penutup yang dikembalikan dipanggil. */
export function showLoadingPopup(title: string, message: string): () => void {
  return showToast("loading", title, message);
}

export async function updateBookMetadata(bookData: any): Promise<Book> {
  const response = await fetch(`${API_BASE_URL}/books`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(bookData),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to update book metadata");
  }
  return result.data;
}

export async function processBookAI(id: number, action: "re-index" | "re-generate"): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/books/process`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, action }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to execute AI processing");
  }
  return result;
}

export async function getSystemStats(): Promise<{ totalBooks: number; totalReads: number; totalQueries: number; activeMembers: number }> {
  const response = await fetch(`${API_BASE_URL}/stats`, {
    method: "GET",
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || "Failed to fetch system stats");
  }
  return result.data;
}
