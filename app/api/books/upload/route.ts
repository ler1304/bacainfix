// ============================================================
// API Route: POST /api/books/upload (Automated Ingestor - Serverless Clean)
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { randomUUID } from "crypto";
import * as fs from "fs";
import * as path from "path";
import { supabase } from "../../../lib/supabase";

// Helper: Call OpenAI to extract metadata
async function extractMetadataWithOpenAI(text: string): Promise<{
  judul: string;
  penulis: string;
  kategori: string;
  sinopsisAI: string;
}> {
  const apiKey = process.env.OPENAI_API_KEY;
  const defaultMetadata = {
    judul: "Buku Baru Tanpa Judul",
    penulis: "Penulis Tidak Dikenal",
    kategori: "Sains & Sejarah",
    sinopsisAI: "Sinopsis otomatis gagal digenerasi oleh AI.",
  };

  if (!apiKey || apiKey === "your-openai-api-key-here") {
    // If no OpenAI key, fall back to Gemini
    return extractMetadataWithGemini(text);
  }

  const prompt = `
  You are an expert digital librarian. Analyze the following text extracted from the beginning pages of a book PDF.
  Extract the Title (judul), Author (penulis), Category (kategori), and a short 2-sentence synopsis (sinopsisAI) in Indonesian.
  
  Valid categories are ONLY: "Bisnis & Self-Dev", "Filsafat & Psikologi", "Sains & Sejarah", "Sastra & Fiksi", "Teknologi & Bisnis". Choose the closest match.

  Output your response as a valid JSON object ONLY. Do not include markdown formatting or backticks.
  JSON structure:
  {
    "judul": "...",
    "penulis": "...",
    "kategori": "...",
    "sinopsisAI": "..."
  }

  Text:
  ${text.slice(0, 3000)}
  `;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
        messages: [
          { role: "system", content: "You are an expert digital librarian. Return JSON only." },
          { role: "user", content: prompt }
        ],
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API returned status ${response.status}`);
    }

    const data = await response.json();
    const replyText = data.choices[0].message.content.trim();
    return JSON.parse(replyText);
  } catch (error) {
    console.error("Failed to parse metadata with OpenAI:", error);
    return extractMetadataWithGemini(text);
  }
}

// Helper: Call Gemini to extract metadata from the first page text (fallback)
async function extractMetadataWithGemini(text: string): Promise<{
  judul: string;
  penulis: string;
  kategori: string;
  sinopsisAI: string;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  const defaultMetadata = {
    judul: "Buku Baru Tanpa Judul",
    penulis: "Penulis Tidak Dikenal",
    kategori: "Sains & Sejarah",
    sinopsisAI: "Sinopsis otomatis gagal digenerasi oleh AI.",
  };

  if (!apiKey || apiKey === "your-gemini-api-key-here") {
    console.warn("No GEMINI_API_KEY found. Falling back to default metadata.");
    return defaultMetadata;
  }

  const prompt = `
  You are an expert digital librarian. Analyze the following text extracted from the beginning pages of a book PDF.
  Extract the Title (judul), Author (penulis), Category (kategori), and a short 2-sentence synopsis (sinopsisAI) in Indonesian.
  
  Valid categories are ONLY: "Bisnis & Self-Dev", "Filsafat & Psikologi", "Sains & Sejarah", "Sastra & Fiksi", "Teknologi & Bisnis". Choose the closest match.

  Output your response as a valid JSON object ONLY. Do not include markdown formatting or backticks.
  JSON structure:
  {
    "judul": "...",
    "penulis": "...",
    "kategori": "...",
    "sinopsisAI": "..."
  }

  Text:
  ${text.slice(0, 3000)}
  `;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API returned status ${response.status}`);
    }

    const data = await response.json();
    let replyText = data.candidates[0].content.parts[0].text.trim();
    
    if (replyText.startsWith("```")) {
      replyText = replyText.replace(/```json|```/g, "").trim();
    }

    return JSON.parse(replyText);
  } catch (error) {
    console.error("Failed to parse metadata with Gemini:", error);
    return defaultMetadata;
  }
}

// Helper: Get embeddings from OpenAI API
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
    throw new Error(`OpenAI API error: ${errorText}`);
  }

  const json = await response.json();
  return json.data[0].embedding;
}

// Helper: Chunk text into overlapping segments of fixed length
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

// Helper: Split text into reader-friendly pages
function splitIntoPages(text: string, pageSize = 2000): string[] {
  const pages: string[] = [];
  let index = 0;
  while (index < text.length) {
    pages.push(text.slice(index, index + pageSize));
    index += pageSize;
  }
  return pages;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const pdfFile = formData.get("pdf") as File | null;
    const coverFile = formData.get("cover") as File | null;
    const rawText = (formData.get("text") as string || "").trim();

    if (!pdfFile) {
      return NextResponse.json(
        { success: false, message: "File PDF harus diunggah." },
        { status: 400 }
      );
    }

    if (!rawText) {
      return NextResponse.json(
        { success: false, message: "Teks konten buku tidak boleh kosong." },
        { status: 400 }
      );
    }

    // Di Vercel folder public/ tidak bisa ditulisi, jadi Supabase Storage wajib ada.
    if (!supabase && process.env.VERCEL) {
      return NextResponse.json(
        { success: false, message: "Supabase Storage belum diatur di Vercel (NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY)." },
        { status: 500 }
      );
    }

    // 1. Convert PDF to buffer for saving
    const arrayBuffer = await pdfFile.arrayBuffer();
    const pdfBuffer = Buffer.from(arrayBuffer);

    // 2. Extract Metadata (Title, Author, etc.) with OpenAI
    const metadata = await extractMetadataWithOpenAI(rawText);

    // Override with custom filename if LLM returned default values
    if (metadata.judul === "Buku Baru Tanpa Judul") {
      const baseName = pdfFile.name.replace(/\.[^/.]+$/, ""); // strip extension
      if (baseName.includes("-")) {
        const parts = baseName.split("-");
        metadata.judul = parts[0].trim();
        metadata.penulis = parts.slice(1).join("-").trim();
      } else {
        metadata.judul = baseName;
      }
    }

    // 3. Create Book Record in PostgreSQL Database
    const pages = splitIntoPages(rawText, 2500);
    const newBook = await prisma.book.create({
      data: {
        judul: metadata.judul,
        penulis: metadata.penulis,
        kategori: metadata.kategori,
        cover: "",
        coverColor: "bg-indigo-500",
        coverBgColor: "bg-indigo-50",
        type: "ebook",
        reads: 0,
        downloads: 0,
        sinopsisAI: metadata.sinopsisAI,
        hargaCetak: 0, // kolom lama, tidak dipakai lagi
        konten: pages,
        isPublished: false,
        status: "draft",
      },
    });

    // 4. Simpan berkas: Supabase Storage kalau diatur, selain itu folder public/ lokal
    const saveFile = async (folder: string, name: string, storageName: string, data: Buffer, contentType: string) => {
      if (supabase) {
        const { error } = await supabase.storage
          .from("books")
          .upload(storageName, data, { contentType, upsert: true });
        if (error) throw new Error(`Gagal menyimpan ${storageName} ke Supabase Storage: ${error.message}`);
        return supabase.storage.from("books").getPublicUrl(storageName).data.publicUrl;
      }

      const dir = path.join(process.cwd(), "public", folder);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, name), data);
      return `/${folder}/${name}`;
    };

    let finalPdfUrl: string;
    let finalCoverUrl: string | null = null;

    try {
      finalPdfUrl = await saveFile("books", `book-${newBook.id}.pdf`, `book-${newBook.id}.pdf`, pdfBuffer, "application/pdf");

      if (coverFile) {
        const coverBuffer = Buffer.from(await coverFile.arrayBuffer());
        finalCoverUrl = await saveFile("covers", `book-${newBook.id}.png`, `cover-${newBook.id}.png`, coverBuffer, "image/png");
      }
    } catch (saveError) {
      // Jangan tinggalkan draf tanpa berkas
      await prisma.book.delete({ where: { id: newBook.id } });
      throw saveError;
    }

    // 6. Update database record with cover/pdf URLs
    await prisma.book.update({
      where: { id: newBook.id },
      data: {
        cover: finalCoverUrl || "",
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        id: newBook.id,
        judul: newBook.judul,
        penulis: newBook.penulis,
        kategori: newBook.kategori,
        sinopsisAI: newBook.sinopsisAI,
        chunksProcessed: 0,
        pdfUrl: finalPdfUrl,
        coverUrl: finalCoverUrl,
        status: "draft",
      },
    });
  } catch (error: any) {
    console.error("POST /api/books/upload error:", error);
    return NextResponse.json(
      { success: false, message: `Server Error: ${error.message || error}\nStack: ${error.stack || ""}` },
      { status: 500 }
    );
  }
}
