"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, KeyRound, LibraryBig, UserRound } from "lucide-react";
import { login, register } from "../services/api";
import { isLibrarian } from "../lib/roles";
import { saveSession } from "../lib/session";
import { Wordmark } from "../components/Wordmark";
import { Tabs } from "../components/ui/Tabs";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";

type Mode = "masuk" | "daftar";
type Errors = Partial<Record<"name" | "email" | "password", string>>;

const DEMO = [
  { label: "Pustakawan", email: "admin@bacain.com", password: "admin123", icon: LibraryBig },
  { label: "Anggota", email: "anggota@bacain.com", password: "anggota123", icon: UserRound },
];

// Hanya path internal yang boleh dipakai sebagai ?next= (cegah open redirect).
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

function Field({ id, label, error, ...rest }: { id: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-foreground">
        {label}
      </label>
      <Input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={error ? "border-danger hover:border-danger" : ""}
        {...rest}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [mode, setMode] = useState<Mode>(params.get("signup") === "true" ? "daftar" : "masuk");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (m: Mode) => {
    setMode(m);
    setErrors({});
    setServerError("");
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (mode === "daftar" && !name.trim()) e.name = "Nama wajib diisi.";
    if (!/^\S+@\S+\.\S+$/.test(email)) e.email = "Masukkan alamat email yang valid.";
    if (!password) e.password = "Password wajib diisi.";
    else if (mode === "daftar" && password.length < 8) e.password = "Password minimal 8 karakter.";
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    setServerError("");
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;

    setLoading(true);
    try {
      const result =
        mode === "masuk" ? await login({ email, password }) : await register({ name: name.trim(), email, password });
      saveSession(result.user);
      router.push(next ?? (isLibrarian(result.user.role) ? "/dashboard" : "/"));
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Terjadi kesalahan. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (d: (typeof DEMO)[number]) => {
    switchMode("masuk");
    setEmail(d.email);
    setPassword(d.password);
  };

  return (
    <div className="relative w-full max-w-[400px]">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-accent-soft" aria-hidden />
      <div className="absolute -bottom-8 -left-10 h-24 w-24 rotate-12 rounded-2xl bg-highlight-soft" aria-hidden />

      <div className="relative rounded-2xl border border-border bg-surface p-6 shadow-lift sm:p-8">
        <div className="flex justify-center">
          <Wordmark />
        </div>
        <p className="mt-2 text-center text-sm text-muted">
          {mode === "masuk" ? "Masuk untuk membaca dan bertanya ke koleksi." : "Buat akun anggota gratis."}
        </p>

        <Tabs<Mode>
          className="mt-6"
          tabs={[
            { value: "masuk", label: "Masuk" },
            { value: "daftar", label: "Daftar" },
          ]}
          value={mode}
          onChange={switchMode}
        />

        <form onSubmit={submit} noValidate className="mt-6 space-y-4">
          {serverError && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/5 px-3 py-2.5 text-sm text-danger">
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden />
              {serverError}
            </div>
          )}
          {mode === "daftar" && (
            <Field id="name" label="Nama" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} />
          )}
          <Field
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
          <Field
            id="password"
            label="Password"
            type="password"
            autoComplete={mode === "masuk" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
          {mode === "daftar" && !errors.password && <p className="-mt-2 text-xs text-muted">Minimal 8 karakter.</p>}
          <Button type="submit" variant="primary" disabled={loading} className="h-11 w-full rounded-lg">
            {loading ? "Memproses..." : mode === "masuk" ? "Masuk" : "Daftar"}
          </Button>
        </form>
      </div>

      <section className="relative mt-6 rounded-2xl border border-border bg-surface-muted p-4">
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <KeyRound size={16} className="text-highlight" aria-hidden />
          Akun demo
        </h2>
        <p className="mt-1 text-xs text-muted">Klik salah satu untuk mengisi formulir.</p>
        <ul className="mt-3 space-y-2">
          {DEMO.map((d) => (
            <li key={d.email}>
              <button
                type="button"
                onClick={() => fillDemo(d)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:border-border-strong"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <d.icon size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{d.label}</span>
                  <span className="block truncate text-xs text-muted">
                    {d.email} / {d.password}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4 py-16">
      <div className="absolute inset-0 bg-dots opacity-70" aria-hidden />
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
