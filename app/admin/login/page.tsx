import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { HebbianBrand } from "@/components/brand/HebbianBrand";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { adminCookieName, verifyAdminSessionToken } from "@/lib/admin/auth";

export default async function AdminLoginPage() {
  const cookieStore = await cookies();
  const session = verifyAdminSessionToken(
    cookieStore.get(adminCookieName)?.value,
  );

  if (session) {
    redirect("/admin/dashboard");
  }

  return (
    <main className="dashboard-shell">
      <div className="content-frame">
        <nav className="top-nav" aria-label="ناوبری ورود مدیر">
          <HebbianBrand compact />
          <div className="top-nav__links">
            <Link href="/" className="nav-link nav-link--primary">
              صفحه اصلی
            </Link>
          </div>
        </nav>

        <section className="section-band mx-auto max-w-xl">
          <header className="section-heading">
            <div>
              <div className="telemetry" dir="ltr">
                ADMIN ACCESS
              </div>
              <h1>ورود مدیر هبیان</h1>
              <p>
                برای دیدن گزارش عملیات کاربران، عملکرد کلاس‌ها و داده‌های
                درگیری معلم و دانش‌آموز وارد پنل مدیریت شوید.
              </p>
            </div>
          </header>

          <AdminLoginForm />
        </section>
      </div>
    </main>
  );
}
