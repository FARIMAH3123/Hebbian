"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Role = "student" | "teacher" | "manager";

const configs: Record<
  Role,
  {
    accent: string;
    deep: string;
    tint: string;
    border: string;
    heading: string;
    sub: string;
    idLabel: string;
    idPlaceholder: string;
    idDir: "rtl" | "ltr";
    target: string;
    footPrompt: string;
    footAction: string;
  }
> = {
  student: {
    accent: "#D81A3E",
    deep: "#A8071F",
    tint: "#FCEAEE",
    border: "#F3CDD5",
    heading: "خوش آمدی!",
    sub: "برای ادامه یادگیری وارد شو.",
    idLabel: "نام کاربری یا کد کلاس",
    idPlaceholder: "نام کاربری یا HB-XXXX-XXXX",
    idDir: "rtl",
    target: "/student/dashboard",
    footPrompt: "هنوز در کلاسی نیستی؟",
    footAction: "با کد بپیوند",
  },
  teacher: {
    accent: "#4E8C1E",
    deep: "#37640F",
    tint: "#EDF7DF",
    border: "#D2E9B9",
    heading: "ورود معلم",
    sub: "به میز کارت وارد شو و کلاس را بساز.",
    idLabel: "ایمیل سازمانی",
    idPlaceholder: "name@school.ir",
    idDir: "ltr",
    target: "/teacher/dashboard",
    footPrompt: "مدرسه‌ات هنوز هبیان ندارد؟",
    footAction: "کلاس بساز",
  },
  manager: {
    accent: "#2C6FB5",
    deep: "#1F5689",
    tint: "#E7F0FA",
    border: "#C3DAF1",
    heading: "ورود مدیر",
    sub: "به نمای کلی مدرسه وارد شو.",
    idLabel: "ایمیل",
    idPlaceholder: "name@school.ir",
    idDir: "ltr",
    target: "/admin/login",
    footPrompt: "مدرسه‌ات را اضافه کن؟",
    footAction: "شروع کن",
  },
};

const roleOptions: Array<{ key: Role; label: string }> = [
  { key: "student", label: "دانش‌آموز" },
  { key: "teacher", label: "معلم" },
  { key: "manager", label: "مدیر" },
];

function BrandMark({ accent }: { accent: string }) {
  return (
    <svg width="38" height="30" viewBox="0 0 130 108" aria-hidden="true">
      <path
        d="M22 84 L52 60 L80 70 L108 30"
        stroke="#fff"
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="84" r="11" fill="#fff" />
      <circle cx="52" cy="60" r="11" fill={accent} />
      <circle cx="80" cy="70" r="11" fill="#fff" />
      <circle cx="108" cy="30" r="13" fill={accent} />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.5 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-2 3.3-4.9 3.3-7.8z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.3 1.1-3.7 1.1-2.8 0-5.2-1.9-6.1-4.5H2.2v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.9 14.5a6.6 6.6 0 0 1 0-4.2V7.5H2.2a11 11 0 0 0 0 9.8z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3 .5 4.1 1.6l3.1-3.1A11 11 0 0 0 2.2 7.5l3.7 2.8C6.8 7.7 9.2 5.4 12 5.4z" />
    </svg>
  );
}

export default function LoginPage() {
  const [role, setRole] = useState<Role>("student");
  const config = configs[role];
  const inputStyle = useMemo(
    () => ({
      width: "100%",
      font: "600 15px 'Vazirmatn'",
      border: "1.5px solid #E4DCCE",
      borderRadius: 13,
      padding: "14px 16px",
      outline: "none",
      background: "#FBFAF6",
      textAlign: config.idDir === "rtl" ? "right" as const : "left" as const,
    }),
    [config.idDir],
  );

  return (
    <main
      dir="rtl"
      className="resource-login-shell"
      style={{
        minHeight: "100vh",
        display: "grid",
        gridTemplateColumns: "1fr 1.05fr",
        background: "#EDE8DF",
        color: "#23232B",
      }}
    >
      <div
        className="resource-login-brand-panel"
        style={{
          position: "relative",
          background: "#16161D",
          color: "#F4F1EC",
          padding: "54px 50px",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <svg
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", opacity: 0.4 }}
          aria-hidden="true"
        >
          <defs>
            <pattern id="girih-login" width="80" height="80" patternUnits="userSpaceOnUse">
              <g fill="none" stroke="#3A3A46" strokeWidth="1">
                <polygon points="40,8 72,40 40,72 8,40" />
                <rect x="17" y="17" width="46" height="46" />
              </g>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#girih-login)" />
        </svg>

        <svg viewBox="0 0 460 560" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.7, pointerEvents: "none" }} aria-hidden="true">
          <g stroke="#2E2E3A" strokeWidth="1.4">
            <line x1="80" y1="120" x2="210" y2="180" />
            <line x1="210" y1="180" x2="160" y2="320" />
            <line x1="160" y1="320" x2="310" y2="380" />
            <line x1="310" y1="380" x2="370" y2="250" />
            <line x1="210" y1="180" x2="370" y2="250" />
            <line x1="160" y1="320" x2="100" y2="440" />
          </g>
          <circle cx="80" cy="120" r="7" fill={config.accent} style={{ animation: "hebbian-pulse 3.2s infinite" }} />
          <circle cx="210" cy="180" r="6" fill="#fff" style={{ animation: "hebbian-pulse 3.6s infinite .4s" }} />
          <circle cx="160" cy="320" r="6" fill={config.accent} style={{ animation: "hebbian-pulse 3.4s infinite .8s" }} />
          <circle cx="310" cy="380" r="7" fill="#fff" style={{ animation: "hebbian-pulse 3.1s infinite .2s" }} />
          <circle cx="370" cy="250" r="6" fill={config.accent} style={{ animation: "hebbian-pulse 3.8s infinite .6s" }} />
          <circle cx="100" cy="440" r="5" fill="#fff" style={{ animation: "hebbian-pulse 3.5s infinite 1s" }} />
        </svg>

        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 11 }}>
          <BrandMark accent={config.accent} />
          <span style={{ font: "800 25px 'Vazirmatn'" }}>هبیان</span>
        </div>

        <div style={{ position: "relative" }}>
          <h2 style={{ font: "900 36px/1.5 'Vazirmatn'", margin: 0, letterSpacing: 0 }}>
            نورون‌هایی که با هم فعال می‌شوند،
            <br />
            با هم سیم‌کشی می‌شوند.
          </h2>
          <p style={{ font: "500 16px/1.9 'Vazirmatn'", color: "rgba(255,255,255,.82)", margin: "18px 0 0", maxWidth: 400 }}>
            پلتفرم یادگیری عصب‌محور - ساخته‌شده برای ذهن‌های بزرگ ایران.
          </p>
        </div>

        <div style={{ position: "relative", font: "500 13px 'Vazirmatn'", color: "rgba(255,255,255,.55)" }}>
          توانا بود هر که دانا بود - فردوسی
        </div>
      </div>

      <div className="resource-login-form-panel" style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: 44 }}>
        <div style={{ width: "100%", maxWidth: 410 }}>
          <Link href="/" style={{ font: "600 13px 'Vazirmatn'", color: "#9A9382", display: "inline-block", marginBottom: 26 }}>
            ← بازگشت به خانه
          </Link>

          <h1 style={{ font: "800 30px 'Vazirmatn'", margin: 0 }}>{config.heading}</h1>
          <p style={{ font: "500 15px 'Vazirmatn'", color: "#6E6A5E", margin: "8px 0 24px" }}>{config.sub}</p>

          <div style={{ font: "700 13px 'Vazirmatn'", color: "#3A3730", marginBottom: 9 }}>نقش خود را انتخاب کن</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
            {roleOptions.map((option) => {
              const active = option.key === role;
              const optionConfig = configs[option.key];

              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setRole(option.key)}
                  style={{
                    flex: 1,
                    font: "700 13.5px 'Vazirmatn'",
                    cursor: "pointer",
                    padding: 12,
                    borderRadius: 12,
                    border: `1.5px solid ${active ? optionConfig.accent : "#E4DCCE"}`,
                    background: active ? optionConfig.tint : "#fff",
                    color: active ? optionConfig.deep : "#6E6A5E",
                    transition: "all .15s",
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <label style={{ font: "700 13px 'Vazirmatn'", color: "#3A3730", display: "block", marginBottom: 7 }}>
            {config.idLabel}
          </label>
          <input placeholder={config.idPlaceholder} style={inputStyle} dir={config.idDir} />

          <label style={{ font: "700 13px 'Vazirmatn'", color: "#3A3730", display: "block", margin: "16px 0 7px" }}>
            رمز عبور
          </label>
          <input type="password" placeholder="••••••••" style={{ ...inputStyle, textAlign: "left" }} dir="ltr" />

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "16px 0 22px" }}>
            <label style={{ display: "flex", alignItems: "center", gap: 7, font: "600 13px 'Vazirmatn'", color: "#5E5A4E", cursor: "pointer" }}>
              <input type="checkbox" style={{ width: 15, height: 15, accentColor: config.accent }} />
              مرا به خاطر بسپار
            </label>
            <a style={{ font: "700 13px 'Vazirmatn'", color: config.accent, cursor: "pointer" }}>رمز را فراموش کردی؟</a>
          </div>

          <Link
            href={config.target}
            style={{
              display: "block",
              textAlign: "center",
              font: "800 16px 'Vazirmatn'",
              background: config.accent,
              color: "#fff",
              padding: 15,
              borderRadius: 14,
              boxShadow: `0 8px 20px -6px ${config.accent}80`,
            }}
          >
            ورود به هبیان
          </Link>

          {role === "student" ? (
            <Link
              href="/student/dashboard"
              style={{
                display: "block",
                textAlign: "center",
                marginTop: 11,
                font: "700 14px 'Vazirmatn'",
                background: "#fff",
                border: "1.5px solid #E4DCCE",
                color: "#3A3730",
                padding: 13,
                borderRadius: 13,
              }}
            >
              ورود با کد کلاس
            </Link>
          ) : null}

          <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "22px 0" }}>
            <div style={{ flex: 1, height: 1, background: "#E0DACE" }} />
            <span style={{ font: "600 12px 'Vazirmatn'", color: "#A89E86" }}>یا</span>
            <div style={{ flex: 1, height: 1, background: "#E0DACE" }} />
          </div>

          <button
            type="button"
            style={{
              width: "100%",
              font: "700 14px 'Vazirmatn'",
              background: "#fff",
              border: "1.5px solid #E4DCCE",
              color: "#3A3730",
              cursor: "pointer",
              padding: 13,
              borderRadius: 13,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <GoogleIcon />
            ورود با گوگل
          </button>

          <p style={{ textAlign: "center", font: "500 14px 'Vazirmatn'", color: "#6E6A5E", margin: "24px 0 0" }}>
            {config.footPrompt}{" "}
            <Link href={role === "student" ? "/student/dashboard" : config.target} style={{ fontWeight: 800, color: config.accent }}>
              {config.footAction}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
