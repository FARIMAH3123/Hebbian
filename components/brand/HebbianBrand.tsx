import Link from "next/link";

type HebbianBrandProps = {
  compact?: boolean;
  href?: string;
};

export function HebbianBrand({ compact = false, href = "/" }: HebbianBrandProps) {
  return (
    <Link href={href} className="hebbian-brand" aria-label="Hebbian home" dir="rtl">
      <svg
        width={compact ? 32 : 36}
        height={compact ? 26 : 29}
        viewBox="0 0 130 108"
        aria-hidden="true"
        className="hebbian-brand__mark"
      >
        <path
          d="M22 84 L52 60 L80 70 L108 30"
          stroke="#16161D"
          strokeWidth="7"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22" cy="84" r="11" fill="#D81A3E" />
        <circle cx="52" cy="60" r="11" fill="#4E8C1E" />
        <circle cx="80" cy="70" r="11" fill="#7FD43B" />
        <circle cx="108" cy="30" r="13" fill="#D81A3E" />
      </svg>
      <span className="hebbian-brand__copy">
        <strong>هبیان</strong>
        {!compact ? <small>یادگیری عصب‌محور</small> : null}
      </span>
    </Link>
  );
}
