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

    // 4. Save files locally in public directory for fallback access
    const booksDir = path.join(process.cwd(), "public", "books");
    const coversDir = path.join(process.cwd(), "public", "covers");

    if (!fs.existsSync(booksDir)) fs.mkdirSync(booksDir, { recursive: true });
    if (!fs.existsSync(coversDir)) fs.mkdirSync(coversDir, { recursive: true });

    const pdfPath = path.join(booksDir, `book-${newBook.id}.pdf`);
    fs.writeFileSync(pdfPath, pdfBuffer);

    // 5. Optional Supabase Storage (only when configured in env); local files above are always kept
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    let finalPdfUrl = `/books/book-${newBook.id}.pdf`;
    let finalCoverUrl = coverFile ? `/covers/book-${newBook.id}.png` : null;

    if (supabase) {
      try {
        console.log(`Uploading book-${newBook.id}.pdf to Supabase Storage books bucket...`);
        const { error: pdfError } = await supabase.storage
          .from("books")
          .upload(`book-${newBook.id}.pdf`, pdfBuffer, {
            contentType: "application/pdf",
            upsert: true,
          });

        if (pdfError) {
          console.error("Supabase PDF upload error:", pdfError.message);
        } else {
          finalPdfUrl = `${supabaseUrl}/storage/v1/object/public/books/book-${newBook.id}.pdf`;
          console.log("Supabase PDF uploaded successfully:", finalPdfUrl);
        }
      } catch (supErr) {
        console.error("Failed uploading PDF to Supabase Storage:", supErr);
      }
    }

    if (coverFile) {
      const coverArrayBuffer = await coverFile.arrayBuffer();
      const coverBuffer = Buffer.from(coverArrayBuffer);
      const coverPath = path.join(coversDir, `book-${newBook.id}.png`);
      fs.writeFileSync(coverPath, coverBuffer);

      if (supabase) {
        try {
          console.log(`Uploading cover-${newBook.id}.png to Supabase Storage books bucket...`);
          const { error: coverError } = await supabase.storage
            .from("books")
            .upload(`cover-${newBook.id}.png`, coverBuffer, {
              contentType: "image/png",
              upsert: true,
            });

          if (coverError) {
            console.error("Supabase Cover upload error:", coverError.message);
          } else {
            finalCoverUrl = `${supabaseUrl}/storage/v1/object/public/books/cover-${newBook.id}.png`;
            console.log("Supabase Cover uploaded successfully:", finalCoverUrl);
          }
        } catch (supErr) {
          console.error("Failed uploading Cover to Supabase Storage:", supErr);
        }
      }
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
