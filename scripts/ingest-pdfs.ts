// ============================================================
// PDF Ingestion Script (RAG Actual Data Processing)
// ============================================================
// Place your PDF books in the "data/pdfs" directory, then run:
// npx tsx scripts/ingest-pdfs.ts

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PDFParse } from "pdf-parse";
import { randomUUID } from "crypto";
import * as fs from "fs";
import * as path from "path";

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL,
    },
  },
});

// Helper: Get embeddings from OpenAI API
async function getEmbedding(text: string): Promise<number[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your-openai-api-key-here") {
    // Generate mock embedding (1536 dimensions) for testing if key is missing
    return new Array(1536).fill(0).map(() => Math.random() - 0.5);
  }

  const response = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "text-embedding-3-small",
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
    currentLength += word.length + 1; // +1 for space

    if (currentLength >= size) {
      chunks.push(currentChunk.join(" "));
      // Keep overlap words
      const overlapWordsCount = Math.floor(currentChunk.length * (overlap / size));
      currentChunk = currentChunk.slice(currentChunk.length - overlapWordsCount);
      currentLength = currentChunk.join(" ").length;
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(" "));
  }

  return chunks.filter(c => c.trim().length > 10);
}

// Helper: Split text into reader-friendly pages (e.g. 2000 characters each)
function splitIntoPages(text: string, pageSize = 2000): string[] {
  const pages: string[] = [];
  let index = 0;
  while (index < text.length) {
    pages.push(text.slice(index, index + pageSize));
    index += pageSize;
  }
  return pages;
}

async function main() {
  console.log("🧠 Starting Actual PDF Ingestion Script...");

  // Sync auto-increment sequence in PostgreSQL after manual seeding
  try {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence('"Book"', 'id'), coalesce(max(id), 0) + 1, false) FROM "Book"`
    );
    console.log("⚙️  PostgreSQL auto-increment sequence synchronized.");
  } catch (err) {
    console.warn("⚠️  Could not sync auto-increment sequence:", err);
  }
  
  const pdfDir = path.join(process.cwd(), "data/pdfs");
  if (!fs.existsSync(pdfDir)) {
    console.log(`📁 Creating directory at ${pdfDir}`);
    fs.mkdirSync(pdfDir, { recursive: true });
  }

  const files = fs.readdirSync(pdfDir).filter((file) => file.toLowerCase().endsWith(".pdf"));

  if (files.length === 0) {
    console.log("\n📭 No PDF files found in 'data/pdfs/' folder.");
    console.log("👉 Please copy your actual PDF files into the 'data/pdfs/' directory and run this script again.");
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey === "your-openai-api-key-here") {
    console.warn("⚠️  WARNING: No valid OPENAI_API_KEY found in .env. Mock embeddings will be generated.");
  }

  console.log(`📚 Found ${files.length} PDF file(s) for ingestion.\n`);

  for (const file of files) {
    const filePath = path.join(pdfDir, file);
    console.log(`📄 Parsing: "${file}"...`);

    let parser: any = null;
    try {
      // 1. Read PDF text
      const dataBuffer = fs.readFileSync(filePath);
      parser = new PDFParse({ data: dataBuffer });
      const pdfData = await parser.getText();
      const rawText = pdfData.text.replace(/\r/g, "").trim();

      if (!rawText) {
        console.warn(`  ⚠️  No text could be extracted from "${file}". Skipping.`);
        continue;
      }

      console.log(`  └ Extracted ${rawText.length} characters of text.`);

      // 2. Parse title and author from filename (e.g. "Atomic Habits - James Clear.pdf")
      const baseName = path.basename(file, ".pdf");
      let judul = baseName;
      let penulis = "Unknown";
      if (baseName.includes("-")) {
        const parts = baseName.split("-");
        judul = parts[0].trim();
        penulis = parts.slice(1).join("-").trim();
      }

      // Check if book already exists
      let book = await prisma.book.findFirst({
        where: { judul, penulis },
      });

      // Split text into reader pages
      const pages = splitIntoPages(rawText, 2500);

      if (!book) {
        // Create new Book record
        book = await prisma.book.create({
          data: {
            judul,
            penulis,
            kategori: "Sains & Sejarah", // Default category, user can edit in DB
            cover: "📖",
            coverColor: "bg-indigo-500",
            coverBgColor: "bg-indigo-50",
            type: "ebook",
            reads: 0,
            downloads: 0,
            sinopsisAI: `Analisis otomatis untuk buku "${judul}" oleh ${penulis}.`,
            hargaCetak: 0,
            konten: pages,
            isPublished: true,
            tier: "free",
          },
        });
        console.log(`  └ Created Book record in DB with ID: ${book.id}`);
      } else {
        // Update existing book's content
        book = await prisma.book.update({
          where: { id: book.id },
          data: { konten: pages },
        });
        console.log(`  └ Book record already exists. Updated text pages for ID: ${book.id}`);
        // Clear previous chunks for this book
        await prisma.bookChunk.deleteMany({
          where: { bookId: book.id },
        });
      }

      // 3. Chunk text and generate vector embeddings
      const chunks = chunkText(rawText, 800, 150);
      console.log(`  └ Divided text into ${chunks.length} chunks. Generating embeddings...`);

      let chunkCount = 0;
      for (let i = 0; i < chunks.length; i++) {
        const chunkContent = chunks[i];
        try {
          const embedding = await getEmbedding(chunkContent);
          const embeddingString = `[${embedding.join(",")}]`;
          const chunkId = randomUUID();

          // Insert using raw SQL because pgvector is an Unsupported type in native Prisma query builders
          await prisma.$executeRawUnsafe(
            `INSERT INTO "BookChunk" ("id", "bookId", "chunkIndex", "content", "embedding") 
             VALUES ('${chunkId}', ${book.id}, ${i}, $1, '${embeddingString}'::vector)`,
            chunkContent
          );
          chunkCount++;
        } catch (err) {
          console.error(`    ❌ Failed to embed chunk #${i}:`, err);
        }
      }

      console.log(`  ✅ Successfully ingested "${judul}".`);
      console.log(`     👉 ACTION REQUIRED: Please rename this file in your Supabase Storage bucket to: "book-${book.id}.pdf"\n`);

    } catch (err) {
      console.error(`  ❌ Failed to process PDF "${file}":`, err);
    } finally {
      if (parser) {
        try {
          await parser.destroy();
        } catch (_) {}
      }
    }
  }

  console.log("🎉 PDF Ingestion completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Fatal error during PDF ingestion:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
