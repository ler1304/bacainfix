import Link from "next/link";
import { BookOpen } from "lucide-react";

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 rounded-md text-foreground ${className}`}>
      <BookOpen aria-hidden size={20} className="text-accent" />
      <span className="font-serif text-xl font-medium tracking-tight">Bacain</span>
    </Link>
  );
}
