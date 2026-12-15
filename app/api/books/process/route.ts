import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

// Helper: Call OpenAI or Gemini to extract synopsis from text
async function generateSynopsis(text: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  const prompt = `Jelaskan ringkasan atau sinopsis singkat dalam Bahasa Indonesia sebanyak 2 kalimat dari konten buku berikut:\n\n${text.slice(0, 3000)}`;

  if (apiKey && apiKey !== "your-openai-api-key-here") {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (response.ok) {
        const data = await response.json();
        return data.choices[0].message.content.trim();
      }
    } catch (e) {
      console.error("OpenAI synopsis fail:", e);
    }
  }

  // Fallback to Gemini
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey && geminiKey !== "your-gemini-api-key-here") {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (response.ok) {
        const data = await response.json();
        return data.candidates[0].content.parts[0].text.trim();
      }
    } catch (e) {
      console.error("Gemini synopsis fail:", e);
    }
  }

  return "Sinopsis otomatis gagal digenerasi oleh AI.";
}

// Helper: Get OpenAI embeddings
async function getEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your-openai-api-key-here") {
    return new Array(1536).fill(0).map(() => Math.random() - 0.5);
  }

  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
      input: text,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI embeddings error: ${errorText}`);
  }

  const json = await response.json();
  return json.data[0].embedding;
}

function chunkText(text: string, size = 800, overlap = 150): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let currentChunk: string[] = [];
  let currentLength = 0;

  for (const word of words) {
    currentChunk.push(word);
    currentLength += word.length + 1;

    if (currentLength >= size) {
      chunks.push(currentChunk.join(" "));
      const overlapWordsCount = Math.floor(currentChunk.length * (overlap / size));
      currentChunk = currentChunk.slice(currentChunk.length - overlapWordsCount);
      currentLength = currentChunk.join(" ").length;
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(" "));
  }
  return chunks.filter((c) => c.trim().length > 10);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { id, action } = body;

    if (!id || !action) {
      return NextResponse.json(
        { success: false, message: "ID buku dan tindakan (action) diperlukan." },
        { status: 400 }
      );
    }

    const book = await prisma.book.findUnique({
      where: { id: Number(id) },
    });

    if (!book) {
      return NextResponse.json(
        { success: false, message: "Buku tidak ditemukan." },
        { status: 404 }
      );
    }

    const rawText = book.konten.join("\n");

    if (action === "re-generate") {
      const synopsis = await generateSynopsis(rawText);
      const updated = await prisma.book.update({
        where: { id: book.id },
        data: {
          sinopsisAI: synopsis,
          status: "diproses AI",
        },
      });
      return NextResponse.json({
        success: true,
        message: "Sinopsis berhasil diperbarui oleh AI.",
        data: updated,
      });
    }

    if (action === "re-index") {
      // 1. Clear existing chunks
      await prisma.bookChunk.deleteMany({
        where: { bookId: book.id },
      });

      // 2. Generate new chunks & embeddings
      const chunks = chunkText(rawText, 800, 150);
      let ingestedCount = 0;

      for (let i = 0; i < chunks.length; i++) {
        const chunkContent = chunks[i];
        try {
          const embedding = await getEmbedding(chunkContent);
          const embeddingString = `[${embedding.join(",")}]`;
          const chunkId = randomUUID();

          await prisma.$executeRawUnsafe(
            `INSERT INTO "BookChunk" ("id", "bookId", "chunkIndex", "content", "embedding") 
             VALUES ('${chunkId}', ${book.id}, ${i}, $1, '${embeddingString}'::vector)`,
            chunkContent
          );
          ingestedCount++;
        } catch (err) {
          console.error(`Re-index error for chunk #${i}:`, err);
        }
      }

      const updated = await prisma.book.update({
        where: { id: book.id },
        data: {
          status: "diproses AI",
        },
      });

      return NextResponse.json({
        success: true,
        message: `Buku berhasil di-index ulang (${ingestedCount} chunks diproses).`,
        data: updated,
      });
    }

    return NextResponse.json(
      { success: false, message: "Aksi tidak dikenal." },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("POST /api/books/process error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Gagal memproses buku." },
      { status: 500 }
    );
  }
}
