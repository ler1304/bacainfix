import Link from "next/link";
import type { Book } from "../../types";
import { BookCover } from "./BookCover";

export function BookCard({ book }: { book: Pick<Book, "id" | "judul" | "penulis" | "kategori" | "cover"> }) {
  return (
    <Link href={`/katalog/${book.id}`} className="group block rounded-md">
      <div className="transition-transform duration-200 ease-out group-hover:-translate-y-1.5">
        <BookCover title={book.judul} author={book.penulis} cover={book.cover} size="md" />
      </div>
      <div className="mt-3 space-y-1">
        <p className="text-xs text-muted">{book.kategori}</p>
        <h3 className="font-serif text-base leading-snug text-foreground line-clamp-2 group-hover:text-accent">
          {book.judul}
        </h3>
        <p className="text-sm text-muted line-clamp-1">{book.penulis}</p>
      </div>
    </Link>
  );
}
