"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import { PasswordField, SubmitButton, TextField } from "@/components/auth/AuthFields";
import { MailIcon } from "@/components/auth/icons";
import { createClient } from "@/lib/supabase/client";

function getLoginMessage(code?: string) {
  switch (code) {
    case "email_not_confirmed":
      return "Email belum diverifikasi. Periksa kotak masuk atau folder spam.";
    case "user_banned":
      return "Akun sedang dinonaktifkan. Hubungi administrator sekolah.";
    case "over_request_rate_limit":
      return "Terlalu banyak percobaan login. Tunggu beberapa menit sebelum mencoba lagi.";
    case "invalid_credentials":
      return "Email atau kata sandi salah. Periksa kembali lalu coba lagi.";
    default:
      return "Login belum berhasil. Periksa koneksi internet dan coba kembali.";
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (loginError) {
        setError(getLoginMessage(loginError.code));
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Layanan login tidak dapat dihubungi. Periksa koneksi internet lalu coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Masuk ke SISTer — SMA Islam Cikal Harapan 1">
      <form onSubmit={handleSubmit} className="space-y-[var(--auth-stack)]">
        <TextField id="email" label="Email aktif" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" icon={<MailIcon className="h-5 w-5" />} />
        <PasswordField id="password" label="Kata sandi" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Masukkan kata sandi" />
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <SubmitButton loading={loading} loadingText="Memeriksa akun…">Masuk</SubmitButton>
      </form>
      <p className="mt-[var(--auth-space)] text-center text-[clamp(14px,2.1dvh,15px)] text-slate-800">
        Belum memiliki akun?{" "}
        <Link href="/register" className="ml-1 font-bold text-[#f26a0f]! hover:text-[#d85a05]!">Daftar di sini</Link>
      </p>
    </AuthShell>
  );
}
