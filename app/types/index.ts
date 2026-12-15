// ============================================================
// Bacain — Central Type Definitions
// ============================================================
// These types define the data contracts between the frontend
// and (future) backend. When a real API is connected, update
// the service layer — these types stay the same.
// ============================================================

// ── User & Auth ──────────────────────────────────────────────

export type UserRole = "member" | "librarian";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;       // ISO date
  isBlocked: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: User;
  token: string;           // JWT in real implementation
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

// ── Books ────────────────────────────────────────────────────

export interface Book {
  id: number;
  judul: string;
  penulis: string;
  kategori: string;
  cover: string;           // emoji for now, URL later
  coverColor?: string;     // tailwind bg class
  coverBgColor?: string;   // tailwind bg class
  type: "ebook" | "print" | "both";
  reads: number;
  downloads: number;
  sinopsisAI: string;      // AI-generated synopsis
  konten: string[];         // mock book content paragraphs (for reader)
  authorId?: string;       // link to User.id of the author
  createdAt: string;       // ISO date
  isPublished: boolean;
  status?: string; // "draft" | "diproses AI" | "published"
  _count?: { chunks: number }; // jumlah potongan vektor (dari GET /api/books)
}

export interface BookUploadRequest {
  judul: string;
  kategori: string;
  file: File | null;        // PDF file
}

// ── AI / Chat ────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;       // ISO date
  bookId?: number;         // which book the question is about
  model?: string;          // model yang menjawab (pesan AI)
  error?: boolean;         // pesan AI berisi galat dari API
  sources?: {
    bookId: number;
    bookTitle: string;
    chunkText: string;
    pageNumber: number;
  }[];
}

export interface AIChatRequest {
  query: string;
  selectedModel?: string;  // id dari /api/ai/models, mis. "gpt-4o-mini"
  sourceScope?: "single" | "global";
  bookId?: number;         // for book-specific questions
  chatStyle?: string;      // "akademik" | "santai" | "lucu"
  kategori?: string;       // for filtered RAG search
  userId?: string;
}

export interface AIChatResponse {
  answer: string;
  sources: {
    bookId: number;
    bookTitle: string;
    chunkText: string;
    pageNumber: number;
  }[];
}


// ── Analytics / Logs ─────────────────────────────────────────

export type EventType = "page_view" | "book_read" | "book_download" | "book_purchase" | "ai_query";

export interface LogEvent {
  id: string;
  userId: string;
  eventType: EventType;
  bookId?: number;
  metadata?: Record<string, string>;
  timestamp: string;
}

export interface DashboardStats {
  totalBooks: number;
  totalReads: number;
  totalDownloads: number;
  activeUsers: number;
  aiQueries: number;
  aiAccuracy: number;       // percentage
}

export interface AuthorStats {
  totalPublished: number;
  totalViews: number;
  totalDownloads: number;
  totalRevenue: number;
  books: AuthorBookStat[];
}

export interface AuthorBookStat {
  bookId: number;
  judul: string;
  views: number;
  downloads: number;
  revenue: number;
  publishedAt: string;
}

// ── API Response Wrappers ────────────────────────────────────
// Standard response envelope for the future REST API

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}
