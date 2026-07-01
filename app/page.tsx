import Link from "next/link";

function HebbianMark({ muted = false }: { muted?: boolean }) {
  const stroke = muted ? "#A89E86" : "#16161D";
  const red = muted ? "#A89E86" : "#D81A3E";
  const green = muted ? "#A89E86" : "#4E8C1E";
  const lightGreen = muted ? "#A89E86" : "#7FD43B";

  return (
    <svg width={muted ? "26" : "36"} height={muted ? "21" : "29"} viewBox="0 0 130 108">
      <path
        d="M22 84 L52 60 L80 70 L108 30"
        stroke={stroke}
        strokeWidth={muted ? "8" : "7"}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="84" r="11" fill={red} />
      {!muted ? (
        <>
          <circle cx="52" cy="60" r="11" fill={green} />
          <circle cx="80" cy="70" r="11" fill={lightGreen} />
        </>
      ) : null}
      <circle cx="108" cy="30" r="13" fill={red} />
    </svg>
  );
}

function GirihBackdrop() {
  return (
    <svg
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 0,
        opacity: 0.45,
      }}
      aria-hidden="true"
    >
      <defs>
        <pattern id="girih-home" width="78" height="78" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#1C5B57" strokeWidth="1" opacity="0.09">
            <polygon points="39,7 71,39 39,71 7,39" />
            <rect x="16" y="16" width="46" height="46" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#girih-home)" />
    </svg>
  );
}

function NeuralHeroMap() {
  return (
    <svg
      viewBox="0 0 1000 320"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        opacity: 0.85,
      }}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <g stroke="#16161D" strokeWidth="1" opacity="0.1">
        <line x1="120" y1="90" x2="250" y2="150" />
        <line x1="250" y1="150" x2="200" y2="250" />
        <line x1="250" y1="150" x2="400" y2="110" />
        <line x1="760" y1="90" x2="860" y2="180" />
        <line x1="860" y1="180" x2="780" y2="260" />
        <line x1="760" y1="90" x2="640" y2="150" />
      </g>
      <circle cx="120" cy="90" r="5" fill="#D81A3E" style={{ animation: "hebbian-pulse 3.2s infinite" }} />
      <circle cx="250" cy="150" r="6" fill="#4E8C1E" style={{ animation: "hebbian-pulse 3.6s infinite .4s" }} />
      <circle cx="400" cy="110" r="5" fill="#7FD43B" style={{ animation: "hebbian-pulse 3.4s infinite .8s" }} />
      <circle cx="760" cy="90" r="5" fill="#D81A3E" style={{ animation: "hebbian-pulse 3.5s infinite .2s" }} />
      <circle cx="860" cy="180" r="6" fill="#4E8C1E" style={{ animation: "hebbian-pulse 3.1s infinite .6s" }} />
      <circle cx="640" cy="150" r="5" fill="#7FD43B" style={{ animation: "hebbian-pulse 3.8s infinite 1s" }} />
    </svg>
  );
}

function DarkNeuralBand() {
  return (
    <section style={{ margin: "34px 0 60px" }}>
      <div
        style={{
          position: "relative",
          background: "#16161D",
          borderRadius: 24,
          padding: "50px 44px",
          textAlign: "center",
          color: "#F4F1EC",
          overflow: "hidden",
        }}
      >
        <svg
          viewBox="0 0 900 240"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0.5 }}
          aria-hidden="true"
        >
          <g stroke="#2E2E3A" strokeWidth="1.3">
            <line x1="120" y1="70" x2="260" y2="130" />
            <line x1="260" y1="130" x2="230" y2="200" />
            <line x1="260" y1="130" x2="430" y2="100" />
            <line x1="640" y1="90" x2="760" y2="160" />
          </g>
          <circle cx="120" cy="70" r="6" fill="#7FD43B" style={{ animation: "hebbian-pulse 3s infinite" }} />
          <circle cx="260" cy="130" r="7" fill="#fff" style={{ animation: "hebbian-pulse 3.4s infinite .4s" }} />
          <circle cx="430" cy="100" r="6" fill="#D81A3E" style={{ animation: "hebbian-pulse 3.2s infinite .8s" }} />
          <circle cx="760" cy="160" r="6" fill="#7FD43B" style={{ animation: "hebbian-pulse 3.6s infinite .2s" }} />
        </svg>
        <div style={{ position: "relative" }}>
          <h2
            style={{
              font: "900 30px/1.5 'Vazirmatn'",
              margin: 0,
              maxWidth: 720,
              marginInline: "auto",
              letterSpacing: 0,
            }}
          >
            یادگیری تطبیقی از نگاه علوم اعصاب یعنی واکنش درست، در زمان درست.
          </h2>
          <p
            style={{
              font: "500 16px/1.9 'Vazirmatn'",
              color: "#C9C4D6",
              margin: "16px auto 0",
              maxWidth: 690,
            }}
          >
            هبیان از حافظه‌ی خطا، تمرین بازیابی، مرور فاصله‌دار، کاهش بار شناختی و مرز تسلط هر یادگیرنده
            استفاده می‌کند تا مسیر بعدی آموزش فقط بیشتر تمرین کردن نباشد؛ دقیق‌تر تمرین کردن باشد.
          </p>
          <Link
            href="/teacher/dashboard"
            style={{
              display: "inline-block",
              marginTop: 26,
              font: "800 16px 'Vazirmatn'",
              background: "#fff",
              color: "#16161D",
              padding: "14px 30px",
              borderRadius: 13,
            }}
          >
            دیدن جریان آموزشی
          </Link>
        </div>
      </div>
    </section>
  );
}

const intelligenceLoop = [
  {
    label: "یادگیری هوشمند",
    body: "تمرین، آزمون و بازخورد بر اساس آنچه هر دانش‌آموز درست فهمیده، نزدیک به فهم است یا اشتباه ساخته می‌شود.",
    tint: "#FCEAEE",
    color: "#D81A3E",
  },
  {
    label: "تدریس هوشمند",
    body: "معلم از برنامه‌ی درسی و بازخورد واقعی کلاس، طرح درس آماده، توالی آموزش و پرسش‌های شفاهی قابل اجرا می‌گیرد.",
    tint: "#EDF7DF",
    color: "#4E8C1E",
  },
  {
    label: "ارزیابی هوشمند",
    body: "داده‌های یادگیری به گزارش‌های قابل اقدام برای معلم، مدیر، والدین و مؤسسه‌ی آموزشی تبدیل می‌شود.",
    tint: "#E7F0FA",
    color: "#2C6FB5",
  },
];

const benefitCards = [
  {
    title: "تدریس را ساده‌تر می‌کند",
    body: "طرح درس آماده، پرسش‌های کلاسی و مسیر جلسه‌ی بعد را از روی برنامه و بازخورد واقعی کلاس می‌سازد.",
  },
  {
    title: "اثر فوری می‌سازد",
    body: "نقاط ضعف، قوت و آمادگی هر دانش‌آموز را زودتر آشکار می‌کند تا مداخله به بعد از کارنامه موکول نشود.",
  },
  {
    title: "نتیجه را قابل استناد می‌کند",
    body: "گزارش پیشرفت، مشارکت، آزمون و روند فهم را برای تصمیم آموزشی و مدیریتی در یک تصویر روشن جمع می‌کند.",
  },
  {
    title: "استراتژی مدرسه را تقویت می‌کند",
    body: "مدیر می‌بیند کدام کلاس‌ها سریع‌تر پیش می‌روند و شکاف‌ها فردی‌اند یا در سطح برنامه‌ی درسی تکرار می‌شوند.",
  },
  {
    title: "بار کاری را کاهش می‌دهد",
    body: "برنامه‌ریزی، طراحی تمرین و تحلیل پاسخ‌ها از کار شبانه‌ی فرساینده به یک جریان کوتاه و قابل پیگیری تبدیل می‌شود.",
  },
  {
    title: "منابع را بهتر مصرف می‌کند",
    body: "توجه معلم و مدرسه روی دانش‌آموزان، مباحث و کلاس‌هایی متمرکز می‌شود که واقعاً به اقدام بعدی نیاز دارند.",
  },
];

const roleCards = [
  {
    href: "/teacher/dashboard",
    icon: "۱",
    title: "برای معلم",
    body: "طرح درس روزانه، پرسش شفاهی، سنجش فهم کلاس و پیشنهاد جلسه‌ی بعد؛ بر اساس حافظه‌ی واقعی از آنچه در کلاس رخ داده است.",
    action: "ورود به میز معلم",
    tint: "#EDF7DF",
    color: "#4E8C1E",
  },
  {
    href: "/student/dashboard",
    icon: "۲",
    title: "برای دانش‌آموز",
    body: "تمرین و بازخورد شخصی که خطا را نشانه‌ی مسیر یادگیری می‌بیند، نه برچسب توانایی؛ هر پاسخ، مسیر بعدی را دقیق‌تر می‌کند.",
    action: "ورود به فضای دانش‌آموز",
    tint: "#FCEAEE",
    color: "#D81A3E",
  },
  {
    icon: "۳",
    title: "برای والدین",
    body: "گزارش کوتاه روزانه و تصویر هفتگی از فعالیت، روند فهم و یک نکته‌ی مهم از پیشرفت فرزند؛ ساده، انسانی و قابل اعتماد.",
    action: "گزارش روشن برای خانه",
    tint: "#FFF4D8",
    color: "#9A6B00",
  },
  {
    href: "/admin/login",
    icon: "۴",
    title: "برای مدیر و مؤسسه آموزشی",
    body: "دیدن مسیر یادگیری در سطح کلاس، پایه، درس و مدرسه؛ برای تصمیم‌گیری دقیق‌تر، برنامه‌ریزی بلندمدت و گفت‌وگوی شفاف با خانواده‌ها.",
    action: "ورود مدیر مدرسه",
    tint: "#E7F0FA",
    color: "#2C6FB5",
  },
];

export default function Home() {
  return (
    <main
      dir="rtl"
      style={{
        position: "relative",
        minHeight: "100vh",
        background: "#EDE8DF",
        color: "#23232B",
        overflowX: "hidden",
      }}
    >
      <GirihBackdrop />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 1100, margin: "0 auto", padding: "0 26px" }}>
        <nav
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "22px 0",
            flexWrap: "wrap",
          }}
        >
          <Link href="/" style={{ display: "flex", alignItems: "center", gap: 11 }}>
            <HebbianMark />
            <span style={{ font: "800 24px 'Vazirmatn'" }}>هبیان</span>
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
            <Link href="/student/dashboard" style={{ font: "600 14px 'Vazirmatn'", color: "#5E5A4E", padding: "9px 13px" }}>
              دانش‌آموز
            </Link>
            <Link href="/teacher/dashboard" style={{ font: "600 14px 'Vazirmatn'", color: "#5E5A4E", padding: "9px 13px" }}>
              معلم
            </Link>
            <Link href="/admin/login" style={{ font: "600 14px 'Vazirmatn'", color: "#5E5A4E", padding: "9px 13px" }}>
              مدیر و مؤسسه
            </Link>
            <Link
              href="/login"
              style={{
                font: "800 14px 'Vazirmatn'",
                background: "#D81A3E",
                color: "#fff",
                padding: "11px 20px",
                borderRadius: 12,
                boxShadow: "0 6px 16px -6px rgba(216,26,62,.5)",
              }}
            >
              ورود به هبیان
            </Link>
          </div>
        </nav>

        <section style={{ position: "relative", textAlign: "center", padding: "54px 0 38px" }}>
          <NeuralHeroMap />
          <div style={{ position: "relative", maxWidth: 820, margin: "0 auto" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                font: "800 12px 'Vazirmatn'",
                color: "#37640F",
                background: "#EDF7DF",
                border: "1px solid #D2E9B9",
                padding: "8px 15px",
                borderRadius: 30,
              }}
            >
              ACTIONABLE INTELLIGENCE IN EDUCATIONAL ECOSYSTEM
            </span>
            <h1 style={{ font: "900 50px/1.28 'Vazirmatn'", margin: "22px 0 0", letterSpacing: 0 }}>
              هوشِ قابل اقدام برای زیست‌بوم آموزش
            </h1>
            <p
              style={{
                font: "500 18px/1.95 'Vazirmatn'",
                color: "#5E5A4E",
                margin: "20px auto 0",
                maxWidth: 700,
              }}
            >
              هبیان داده‌های روزمره‌ی یادگیری را به تصمیم آموزشی تبدیل می‌کند: برای دانش‌آموز تمرین شخصی
              می‌سازد، برای معلم طرح درس و مداخله‌ی بعدی پیشنهاد می‌دهد، و برای مدیران و مؤسسه‌های آموزشی
              ایران تصویر زنده‌ای از پیشرفت، شکاف‌ها و اثر آموزش فراهم می‌کند.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 30, flexWrap: "wrap" }}>
              <Link
              href="/login"
                style={{
                  font: "800 16px 'Vazirmatn'",
                  background: "#D81A3E",
                  color: "#fff",
                  padding: "15px 30px",
                  borderRadius: 14,
                  boxShadow: "0 8px 20px -6px rgba(216,26,62,.5)",
                }}
              >
                شروع با هبیان
              </Link>
              <Link
                href="/student/dashboard"
                style={{
                  font: "800 16px 'Vazirmatn'",
                  background: "#fff",
                  border: "1.5px solid #E4DCCE",
                  color: "#3A3730",
                  padding: "15px 28px",
                  borderRadius: 14,
                }}
              >
                دیدن تجربه‌ی یادگیرنده
              </Link>
            </div>
          </div>
        </section>

        <section style={{ padding: "18px 0 18px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))", gap: 16 }}>
            {intelligenceLoop.map((item) => (
              <article
                key={item.label}
                style={{
                  background: "#fff",
                  border: "1px solid #E8E1D4",
                  borderRadius: 20,
                  padding: 24,
                  minHeight: 190,
                }}
              >
                <span
                  style={{
                    display: "inline-block",
                    width: 14,
                    height: 14,
                    borderRadius: 999,
                    background: item.color,
                    boxShadow: `0 0 0 8px ${item.tint}`,
                  }}
                />
                <h2 style={{ font: "900 22px/1.45 'Vazirmatn'", margin: "20px 0 0", color: item.color }}>
                  {item.label}
                </h2>
                <p style={{ font: "500 14px/1.85 'Vazirmatn'", color: "#6E6A5E", margin: "8px 0 0" }}>
                  {item.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section style={{ padding: "32px 0 18px" }}>
          <div style={{ textAlign: "center", marginBottom: 26 }}>
            <h2 style={{ font: "800 30px/1.45 'Vazirmatn'", margin: 0 }}>
              از علوم اعصاب یادگیری تا اقدام روزانه
            </h2>
            <p style={{ font: "500 15px/1.9 'Vazirmatn'", color: "#6E6A5E", margin: "10px auto 0", maxWidth: 720 }}>
              هبیان فقط گزارش نمی‌دهد؛ الگوی خطا، زمان فراموشی، بار شناختی و سطح تسلط را به پیشنهاد قابل اجرا برای
              آموزش، تمرین و مدیریت مدرسه تبدیل می‌کند.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 16 }}>
            {benefitCards.map((card) => (
              <article
                key={card.title}
                style={{
                  background: "#fff",
                  border: "1px solid #E8E1D4",
                  borderRadius: 20,
                  padding: 24,
                  minHeight: 180,
                }}
              >
                <h3 style={{ font: "900 20px/1.45 'Vazirmatn'", color: "#D81A3E", margin: 0 }}>{card.title}</h3>
                <p style={{ font: "500 14px/1.85 'Vazirmatn'", color: "#23232B", margin: "10px 0 0" }}>{card.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section style={{ padding: "30px 0 16px" }}>
          <div style={{ textAlign: "center", marginBottom: 26 }}>
            <h2 style={{ font: "800 30px/1.45 'Vazirmatn'", margin: 0 }}>هبیان برای چه کسانی کار می‌کند؟</h2>
            <p style={{ font: "500 15px/1.9 'Vazirmatn'", color: "#6E6A5E", margin: "10px auto 0", maxWidth: 690 }}>
              یک سامانه برای چهار زاویه‌ی اصلی آموزش: یادگیرنده، معلم، خانواده و راهبری آموزشی.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 16 }}>
            {roleCards.map((card) => {
              const content = (
                <>
                  <span
                    style={{
                      width: 50,
                      height: 50,
                      borderRadius: 15,
                      background: card.tint,
                      color: card.color,
                      font: "800 21px 'Vazirmatn'",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {card.icon}
                  </span>
                  <div style={{ font: "800 21px/1.45 'Vazirmatn'", marginTop: 15 }}>{card.title}</div>
                  <p style={{ font: "500 14px/1.85 'Vazirmatn'", color: "#6E6A5E", margin: "8px 0 16px" }}>
                    {card.body}
                  </p>
                  <span style={{ font: "800 14px 'Vazirmatn'", color: card.color }}>{card.action}</span>
                </>
              );

              const cardStyle = {
                display: "block",
                background: "#fff",
                border: "1px solid #E8E1D4",
                borderRadius: 20,
                padding: 26,
                minHeight: 280,
              };

              return card.href ? (
                <Link key={card.title} href={card.href} style={cardStyle}>
                  {content}
                </Link>
              ) : (
                <article key={card.title} style={cardStyle}>
                  {content}
                </article>
              );
            })}
          </div>
        </section>

        <DarkNeuralBand />

        <footer
          style={{
            borderTop: "1px solid #E0DACE",
            padding: "24px 0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <HebbianMark muted />
            <span style={{ font: "700 15px 'Vazirmatn'", color: "#A89E86" }}>هبیان</span>
          </div>
          <span style={{ font: "500 13px 'Vazirmatn'", color: "#A89E86" }}>
            توانا بود هر که دانا بود - فردوسی
          </span>
        </footer>
      </div>
    </main>
  );
}
