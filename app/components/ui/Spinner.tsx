import { Loader2 } from "lucide-react";

export function Spinner({ size = 16, label = "Memuat" }: { size?: number; label?: string }) {
  return <Loader2 size={size} className="animate-spin text-muted" role="status" aria-label={label} />;
}
