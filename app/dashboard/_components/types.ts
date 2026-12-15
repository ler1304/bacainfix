// Bentuk data dari GET /api/admin/monitoring (yang dipakai di dashboard).
export type ChatLog = {
  id: string;
  query: string;
  intent: string;
  retrievalMode: string;
  latencyMs: number;
  selectedModel: string;
  timestamp: string;
};

export type Monitoring = {
  stats: { totalBooks: number; totalChunks: number; avgLatencyMs: number; totalCostUSD: number; totalQueries: number };
  ragChatLogs: ChatLog[];
  citationGaps: { id: string; query: string; gapType: string; timestamp: string }[];
  knowledgeHealth: { totalVectors: number; booksWithVectors: number; totalBooks: number };
  aiCost: Record<string, number> & { total: number };
  searchLog: { query: string; count: number }[];
  bookAnalytics: { bookTitle: string; count: number }[];
};

export type AdminBook = {
  id: number;
  judul: string;
  penulis: string;
  kategori: string;
  cover: string;
  status: string;
  createdAt: string;
  _count?: { chunks: number };
};

export const formatLatency = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} dtk` : `${ms} ms`);

// Latensi hanya ditandai lewat warna teks: hijau < 2 dtk, kuning > 5 dtk.
export const latencyClass = (ms: number) => (ms < 2000 ? "text-accent" : ms > 5000 ? "text-warning" : "text-foreground");
