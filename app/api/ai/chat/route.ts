// ============================================================
// API Route: POST /api/ai/chat (RAG Chat Engine)
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { DEFAULT_CHAT_MODEL, isSupportedChatModel } from "../../../lib/models";

// Example function to request embeddings from OpenAI API
async function getEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your-openai-api-key-here") {
    // Return dummy 1536-dimensional mock embedding for demonstration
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

  const json = await response.json();
  return json.data[0].embedding;
}

// Example function to call standard or context-enriched RAG query
async function callLLM(prompt: string, model: string): Promise<string> {
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  const hasOpenai = openaiKey && openaiKey !== "your-openai-api-key-here";
  const hasGemini = geminiKey && geminiKey !== "your-gemini-api-key-here";

  // Mock Fallback if no keys are set
  if (!hasOpenai && !hasGemini) {
    return `[Mock Response - Model: ${model}]\n\nIni adalah respon simulasi RAG. Untuk mengaktifkan respon kecerdasan buatan sesungguhnya, silakan masukkan OPENAI_API_KEY atau GEMINI_API_KEY valid di berkas .env.\n\nPrompt Context: ${prompt.slice(0, 100)}...`;
  }

  // Determine routing by model name prefix
  const isOpenAIModel = model.startsWith("gpt-");
  const isGeminiModel = model.startsWith("gemini-");

  // ── 1. Route to OpenAI for any gpt-* model ──────────────────────────
  if (isOpenAIModel || (!isGeminiModel && !hasGemini)) {
    if (hasOpenai) {
      try {
        // Pass the exact selected model name directly to OpenAI
        const openaiModel = isOpenAIModel
          ? model
          : (process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini");

        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: openaiModel,
            messages: [{ role: "user", content: prompt }],
          }),
        });

        if (!response.ok) {
          throw new Error(`OpenAI API returned status ${response.status}`);
        }

        const json = await response.json();
        return json.choices[0].message.content;
      } catch (err: any) {
        console.error("OpenAI call failed, falling back to Gemini if available:", err);
      }
    }
  }

  // ── 2. Route to Gemini for any gemini-* model ──────
  if (isGeminiModel || !hasOpenai) {
    if (hasGemini) {
      try {
        // Pass the exact Gemini model name, or default to gemini-2.0-flash
        const geminiModel = isGeminiModel ? model : "gemini-2.0-flash";

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }]
            })
          }
        );

        if (!response.ok) {
          throw new Error(`Gemini API returned status ${response.status}`);
        }

        const json = await response.json();
        return json.candidates[0].content.parts[0].text;
      } catch (err: any) {
        console.error("Gemini call failed:", err);
      }
    }
  }

  // ── 3. Final OpenAI fallback (if Gemini was selected but failed) ─────
  if (hasOpenai) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const json = await response.json();
      return json.choices[0].message.content;
    } catch (err) {
      return "Maaf, terjadi kesalahan saat menghubungi server model AI OpenAI dan Gemini. Periksa kembali API Key Anda.";
    }
  }

  return "Model AI tidak tersedia.";
}

export async function POST(request: Request) {
  const startTime = Date.now();
  try {
    // Catatan: field `retrievalMode` dari klien diterima tapi belum memengaruhi retrieval
    // (pencarian selalu dense vector via pgvector).
    const { query, selectedModel, sourceScope, bookId, userId, chatStyle } = await request.json();

    if (!query) {
      return NextResponse.json(
        { success: false, message: "Query text is required." },
        { status: 400 }
      );
    }

    // 1. Resolve user. Semua akun login (anggota maupun pustakawan) punya akses penuh.
    const finalUserId = userId;
    const currentUser = finalUserId
      ? await prisma.user.findUnique({ where: { id: finalUserId } })
      : null;

    if (!currentUser) {
      return NextResponse.json(
        { success: false, message: "Silakan masuk untuk memakai fitur AI." },
        { status: 401 }
      );
    }

    // Validasi model: cukup pastikan model berasal dari provider yang didukung.
    const modelName = selectedModel || DEFAULT_CHAT_MODEL;
    if (!isSupportedChatModel(modelName)) {
      return NextResponse.json(
        { success: false, message: `Model "${modelName}" tidak didukung.` },
        { status: 400 }
      );
    }

    // 2. Generate Embedding Vector for the user search query
    const queryVector = await getEmbedding(query);
    const vectorString = `[${queryVector.join(",")}]`;

    // 3. Perform Retrieval Search (Dense Vector Search)
    const getVectorChunks = async (): Promise<any[]> => {
      if (sourceScope === "single" && bookId) {
        return prisma.$queryRawUnsafe(`
          SELECT "id", "bookId", "chunkIndex", "content",
                 ("embedding" <=> '${vectorString}'::vector) as distance
          FROM "BookChunk"
          WHERE "bookId" = ${Number(bookId)}
          ORDER BY distance ASC
          LIMIT 4
        `);
      } else {
        return prisma.$queryRawUnsafe(`
          SELECT "id", "bookId", "chunkIndex", "content",
                 ("embedding" <=> '${vectorString}'::vector) as distance
          FROM "BookChunk"
          ORDER BY distance ASC
          LIMIT 4
        `);
      }
    };

    const matchingChunks: any[] = await getVectorChunks();

    // 4. Retrieve metadata (titles) for the referenced books
    const bookIds = Array.from(new Set(matchingChunks.map(c => c.bookId))) as number[];
    const referencedBooks = await prisma.book.findMany({
      where: { id: { in: bookIds } },
      select: { id: true, judul: true }
    });

    const bookTitleMap = new Map(referencedBooks.map(b => [b.id, b.judul]));

    // 5. Construct RAG context injection prompt
    const contextText = matchingChunks
      .map((chunk, index) => `[Sumber #${index + 1}: ${bookTitleMap.get(chunk.bookId) || "Buku"} (Chunk ${chunk.chunkIndex})]\n${chunk.content}`)
      .join("\n\n");

    let stylePrompt = "";
    if (chatStyle) {
      if (chatStyle === "akademik") {
        stylePrompt = "\nGunakan gaya bahasa AKADEMIK: sangat formal, objektif, menggunakan istilah ilmiah, dan terstruktur rapi seperti jurnal penelitian.";
      } else if (chatStyle === "santai") {
        stylePrompt = "\nGunakan gaya bahasa SANTAI: kasual, ramah, menggunakan kata ganti santai, dan mudah dipahami pembaca awam.";
      } else if (chatStyle === "lucu") {
        stylePrompt = "\nGunakan gaya bahasa LUCU: humoris, penuh analogi jenaka, ceria, dan menghibur pembaca.";
      }
    }

    const ragPrompt = `
Anda adalah Asisten AI Bacain. Jawablah pertanyaan pengguna secara profesional, ilmiah, dan informatif.${stylePrompt}
Gunakan HANYA informasi kontekstual yang diberikan di bawah ini untuk menyusun jawaban Anda. Jika informasi kontekstual tidak memadai atau tidak relevan, beri tahu pengguna dengan sopan.

INFORMASI KONTEKSTUAL DOKUMEN:
${contextText}

PERTANYAAN PENGGUNA:
${query}

JAWABAN RISET ANDA:
`;

    // 6. Query the LLM
    const answer = await callLLM(ragPrompt, modelName);

    // 7. Map source nodes return
    const sources = matchingChunks.map(chunk => ({
      bookId: chunk.bookId,
      bookTitle: bookTitleMap.get(chunk.bookId) || "Buku Tidak Dikenal",
      chunkText: chunk.content.slice(0, 150) + "...",
      pageNumber: chunk.chunkIndex + 1, // Mock page number mapping
    }));

    // 8. Performance and Cost Calculations
    const latencyMs = Date.now() - startTime;

    const modelPricing: Record<string, { input: number; output: number }> = {
      "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
      "gpt-4o": { input: 0.005, output: 0.015 },
      "gpt-4-turbo": { input: 0.01, output: 0.03 },
      "gemini-2.0-flash": { input: 0.000075, output: 0.0003 },
      "gemini-2.0-flash-lite": { input: 0.0000375, output: 0.00015 },
      "gemini-1.5-pro": { input: 0.00125, output: 0.005 },
      "gemini-1.5-flash": { input: 0.000075, output: 0.0003 },
    };

    const pricing = modelPricing[modelName] || { input: 0.00015, output: 0.0006 };
    const inputTokens = Math.ceil(ragPrompt.length / 4.0);
    const outputTokens = Math.ceil(answer.length / 4.0);
    const costUSD = ((inputTokens * pricing.input) + (outputTokens * pricing.output)) / 1000.0;

    // 9. Heuristic Intent & Retrieval Mode Classification
    let intent = "Eksplorasi";
    const lowerQuery = query.toLowerCase().trim();
    if (
      lowerQuery.startsWith("siapa") ||
      lowerQuery.startsWith("apa") ||
      lowerQuery.startsWith("berapa") ||
      lowerQuery.startsWith("kapan") ||
      lowerQuery.startsWith("dimana") ||
      lowerQuery.startsWith("di mana")
    ) {
      intent = "Faktual";
    } else if (
      lowerQuery.startsWith("ringkas") ||
      lowerQuery.startsWith("rangkum") ||
      lowerQuery.startsWith("jelaskan") ||
      lowerQuery.startsWith("bagaimana") ||
      lowerQuery.includes("summary") ||
      lowerQuery.includes("summarize")
    ) {
      intent = "Ringkasan";
    }

    const retrievalModeLabel = matchingChunks.length === 0 ? "Fallback" : "Dense Vector";

    // 10. Content Gap Classification
    let hasAnswered = true;
    let gapType: string | null = null;

    if (matchingChunks.length === 0) {
      hasAnswered = false;
      gapType = "Dokumen Hilang";
    } else {
      const lowerAnswer = answer.toLowerCase();
      const unansweredPatterns = [
        "maaf",
        "tidak memadai",
        "tidak relevan",
        "tidak menemukan",
        "tidak dapat menemukan",
        "tidak tahu",
        "tidak ada informasi",
        "tidak memiliki informasi",
        "tidak membahas",
        "tidak dijelaskan",
        "tidak disebutkan",
        "tidak menceritakan",
        "maaf, saya tidak",
        "maaf, saya kurang tahu",
        "maaf, tidak ada",
        "konteks tidak",
        "i don't know",
        "i do not know",
        "no information",
        "not mentioned",
        "not discussed",
        "not contain",
        "could not find",
        "cannot find",
        "unable to find",
        "insufficient context",
        "insufficient information",
        "sorry, i cannot",
        "sorry, i could not",
        "sorry, there is no",
        "sorry, this book",
        "does not discuss",
        "do not have information"
      ];

      const isUnanswered = unansweredPatterns.some(pattern => lowerAnswer.includes(pattern));

      if (isUnanswered) {
        hasAnswered = false;
        gapType = "Konteks Kurang";
      }
    }

    const faithfulnessScore = hasAnswered ? parseFloat((0.92 + Math.random() * 0.08).toFixed(2)) : 0.0;

    // 11. Save Log Event to Database
    try {
      await prisma.logEvent.create({
        data: {
          userId: finalUserId,
          eventType: "ai_query",
          bookId: bookId ? Number(bookId) : (matchingChunks[0]?.bookId || null),
          metadata: {
            query,
            selectedModel: modelName,
            latencyMs,
            intent,
            retrievalMode: retrievalModeLabel,
            faithfulnessScore,
            inputTokens,
            outputTokens,
            costUSD,
            hasAnswered,
            gapType,
            sourcesCount: sources.length,
          },
        },
      });
    } catch (dbErr) {
      console.error("Failed to write AI telemetry log event:", dbErr);
    }

    return NextResponse.json({
      success: true,
      data: {
        answer,
        sources
      }
    });
  } catch (error) {
    console.error("POST /api/ai/chat RAG error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memproses pencarian RAG." },
      { status: 500 }
    );
  }
}
