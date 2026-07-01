"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";

export function AdminLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("admin@hebbian.local");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = (await response.json()) as {
        success?: boolean;
        message?: string;
      };

      if (!response.ok || !data.success) {
        throw new Error(data.message ?? "ورود مدیر انجام نشد.");
      }

      router.replace("/admin/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form
      onSubmit={submitLogin}
      className="mt-6 rounded-lg border border-hebbian-line bg-hebbian-surface p-5"
    >
      <div className="grid gap-4">
        <label className="text-sm font-bold text-hebbian-ink">
          نام کاربری مدیر
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            dir="ltr"
            className="mt-2 w-full rounded-lg border border-hebbian-line px-3 py-3"
            required
          />
        </label>

        <label className="text-sm font-bold text-hebbian-ink">
          رمز عبور
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            dir="ltr"
            className="mt-2 w-full rounded-lg border border-hebbian-line px-3 py-3"
            required
          />
        </label>
      </div>

      {message ? (
        <p className="mt-4 rounded-lg border border-hebbian-red/30 bg-hebbian-surface-raised px-4 py-3 text-sm text-hebbian-red">
          {message}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isBusy}
        className="mt-5 w-full rounded-lg bg-hebbian-pink px-5 py-3 text-sm font-black text-white disabled:opacity-60"
      >
        {isBusy ? "در حال ورود..." : "ورود به پنل مدیریت"}
      </button>
    </form>
  );
}
