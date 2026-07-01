import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { AdminActivityReportPanel } from "@/components/admin/AdminActivityReportPanel";
import { HebbianBrand } from "@/components/brand/HebbianBrand";
import { adminCookieName, verifyAdminSessionToken } from "@/lib/admin/auth";

export default async function AdminDashboardPage() {
  const cookieStore = await cookies();
  const session = verifyAdminSessionToken(
    cookieStore.get(adminCookieName)?.value,
  );

  if (!session) {
    redirect("/admin/login");
  }

  return (
    <main className="dashboard-shell">
      <div className="content-frame">
        <nav className="top-nav" aria-label="ناوبری پنل مدیریت">
          <HebbianBrand compact />
          <div className="top-nav__links">
            <Link href="/teacher/dashboard" className="nav-link">
              داشبورد معلم
            </Link>
            <Link href="/" className="nav-link nav-link--primary">
              صفحه اصلی
            </Link>
          </div>
        </nav>

        <header className="dashboard-heading">
          <div>
            <div className="telemetry" dir="ltr">
              HEBBIAN ADMIN · LIVE OPERATIONS
            </div>
            <h1>پنل مدیریت هبیان</h1>
            <p>
              این بخش مرکز مشاهده عملکرد کاربران، کلاس‌ها، ارزیابی‌ها و
              تعامل‌های ثبت‌شده در پلتفرم است.
            </p>
          </div>
          <div className="dashboard-heading__metric">
            <strong dir="ltr">ADMIN</strong>
            <span>{session.username}</span>
          </div>
        </header>

        <AdminActivityReportPanel />
      </div>
    </main>
  );
}
