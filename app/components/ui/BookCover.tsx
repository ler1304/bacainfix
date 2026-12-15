import Image from "next/image";

// Palet sampul: satu-satunya pengecualian warna di luar token desain.
// Setiap pasangan latar/teks sudah dicek kontrasnya (>= 4.5:1).
const COVER_PALETTE = [
  { name: "hijau tua", bg: "#2F4A3A", fg: "#EFE9DC" },
  { name: "krem", bg: "#EDE6D6", fg: "#3A3428" },
  { name: "terakota pudar", bg: "#9C5B44", fg: "#FBF3EA" },
  { name: "biru abu", bg: "#53626F", fg: "#F1F2F0" },
  { name: "cokelat zaitun", bg: "#5F5938", fg: "#F4F0E2" },
  { name: "abu arang", bg: "#3A3B39", fg: "#E9E8E3" },
] as const;

/** Warna deterministik dari judul (hash djb2), jadi sampul selalu sama untuk buku yang sama. */
function paletteFor(title: string) {
  let h = 5381;
  for (let i = 0; i < title.length; i++) h = ((h << 5) + h + title.charCodeAt(i)) | 0;
  return COVER_PALETTE[Math.abs(h) % COVER_PALETTE.length];
}

/** Field `cover` di DB bisa emoji (data lama) atau path gambar. Hanya path lokal yang dipakai. */
function imageSrc(cover?: string | null) {
  return cover && cover.startsWith("/") ? cover : null;
}

type Size = "sm" | "md" | "lg";

const frame: Record<Size, string> = {
  sm: "w-10 rounded-sm",
  md: "w-full rounded-r-md rounded-l-sm shadow-card",
  lg: "w-48 sm:w-56 rounded-r-lg rounded-l-sm shadow-lift",
};

export function BookCover({
  title,
  author,
  cover,
  size = "md",
  blank = false,
  className = "",
}: {
  /** blank: sampul dekoratif tanpa teks (warna tetap dari judul) */
  blank?: boolean;
  title: string;
  author?: string;
  cover?: string | null;
  size?: Size;
  className?: string;
}) {
  const src = imageSrc(cover);
  const { bg, fg } = paletteFor(title);

  return (
    <div
      className={`relative aspect-[2/3] shrink-0 overflow-hidden border border-border ${frame[size]} ${className}`}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden
    >
      {/* Punggung buku: garis gelap tipis di kiri supaya sampul terasa seperti buku fisik */}
      {size !== "sm" && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-[7%]" style={{ backgroundColor: "rgb(0 0 0 / 0.18)", boxShadow: "1px 0 0 rgb(255 255 255 / 0.12)" }} />
      )}
      {blank ? null : src ? (
        <Image src={src} alt="" fill sizes={size === "lg" ? "224px" : size === "md" ? "240px" : "40px"} className="object-cover" />
      ) : size === "sm" ? (
        <div className="flex h-full items-center justify-center font-serif text-base">{title.charAt(0)}</div>
      ) : (
        <div className={`flex h-full flex-col justify-between ${size === "lg" ? "py-6 pl-8 pr-6" : "py-3 pl-5 pr-3 sm:py-4 sm:pl-6 sm:pr-4"}`}>
          <p
            className={`font-serif leading-tight line-clamp-4 break-words ${
              size === "lg" ? "text-2xl" : "text-base sm:text-lg"
            }`}
          >
            {title}
          </p>
          {author && (
            <div>
              <div className="mb-2 h-px w-8" style={{ backgroundColor: fg, opacity: 0.5 }} />
              <p className={`font-sans line-clamp-2 ${size === "lg" ? "text-sm" : "text-[11px] sm:text-xs"}`}>{author}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
