import type { ReactNode } from "react";

/** Kepala halaman bertekstur titik, dipakai halaman dalam (katalog, dashboard, dst.). */
export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden border-b border-border">
      <div className="absolute inset-0 bg-dots opacity-70" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
        {eyebrow && <p className="text-sm font-medium text-highlight">{eyebrow}</p>}
        <h1 className="mt-1 font-serif text-4xl font-medium tracking-tight text-foreground sm:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{description}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  );
}
