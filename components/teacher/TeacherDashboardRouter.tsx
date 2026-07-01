"use client";

import type { CSSProperties, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  DeepOnboardingForm,
  type GeneratedClassPlan,
} from "@/components/teacher/DeepOnboardingForm";
import {
  ACTIVE_TEACHER_SUBJECT,
  SUBJECT_COMING_SOON_MESSAGE,
  TEACHER_SUBJECTS,
  type TeacherSubject,
} from "@/lib/teacher/pedagogy";

const teacherSessionKey = "hebbianTeacherSessionId";
const teacherNameKey = "hebbianTeacherName";
const teacherAffiliationKey = "hebbianTeacherAffiliation";
const teacherOrganizationKey = "hebbianTeacherOrganizationName";

const colors = {
  canvas: "#EDE8DF",
  warm: "#FBF9F4",
  surface: "#FFFFFF",
  form: "#FBFAF6",
  ink: "#23232B",
  black: "#16161D",
  dim: "#6E6A5E",
  muted: "#9A9382",
  dormant: "#A89E86",
  border: "#E8E1D4",
  borderStrong: "#E0DACE",
  red: "#D81A3E",
  redDeep: "#A8071F",
  green: "#4E8C1E",
  greenLight: "#7FD43B",
  greenTint: "#EDF7DF",
  greenBorder: "#D2E9B9",
  gold: "#C98A00",
  goldDeep: "#9A6B00",
  blue: "#2C6FB5",
  pinkTint: "#FCEAEE",
  pinkBorder: "#F3CDD5",
};

type TeacherView =
  | "overview"
  | "classes"
  | "create"
  | "workspace"
  | "assignments"
  | "students"
  | "reports";

type TeacherClassSummary = {
  classId: string;
  className: string;
  classJoinCode: string;
  classPublicName: string;
  teacherDisplayName: string;
  subject: TeacherSubject;
  createdAt: string;
  hasGeneratedPlan: boolean;
  activeStudents: number;
  completedSessions: number;
  currentTopic: string;
};

type ClassesResponse = {
  success?: boolean;
  message?: string;
  classes?: TeacherClassSummary[];
  classSummary?: TeacherClassSummary;
  classPlan?: GeneratedClassPlan | null;
};

type SafeStudentProfile = GeneratedClassPlan["studentProfiles"][number];
type PublishedAssignment = GeneratedClassPlan["publishedAssignments"][number];
type StudentAttempt = GeneratedClassPlan["studentAttempts"][number];
type ClassPerformanceSummary = GeneratedClassPlan["classPerformanceSummary"];

type StudentsResponse = {
  success?: boolean;
  message?: string;
  studentProfiles?: SafeStudentProfile[];
  publishedAssignments?: PublishedAssignment[];
  studentAttempts?: StudentAttempt[];
  classPerformanceSummary?: ClassPerformanceSummary;
};

type NavKey = Exclude<TeacherView, "create">;

type NavItem = {
  key: NavKey;
  label: string;
  badge?: string;
};

const navItems: NavItem[] = [
  { key: "overview", label: "مرور کلی" },
  { key: "workspace", label: "طراحی درس · AI" },
  { key: "classes", label: "کلاس‌های من" },
  { key: "assignments", label: "ارزیابی و بازخورد" },
  { key: "students", label: "دانش‌آموزان" },
  { key: "reports", label: "گزارش‌ها" },
];

const inputStyle: CSSProperties = {
  width: "100%",
  border: "1.5px solid #E4DCCE",
  borderRadius: 13,
  padding: "14px 16px",
  outline: "none",
  background: colors.form,
  color: colors.ink,
  textAlign: "right",
  fontWeight: 600,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 8,
  color: colors.ink,
  fontSize: 13,
  fontWeight: 800,
};

const primaryButtonStyle: CSSProperties = {
  border: "none",
  borderRadius: 14,
  background: colors.red,
  color: "#FFFFFF",
  padding: "14px 24px",
  fontWeight: 900,
  boxShadow: "0 8px 20px -6px rgba(216,26,62,.5)",
};

const ghostButtonStyle: CSSProperties = {
  border: "1.5px solid #E4DCCE",
  borderRadius: 13,
  background: "#FFFFFF",
  color: "#3A3730",
  padding: "12px 18px",
  fontWeight: 800,
};

function createBrowserId() {
  if (typeof window !== "undefined" && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `teacher-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getOrCreateTeacherSessionId() {
  const existing = window.localStorage.getItem(teacherSessionKey);

  if (existing) {
    return existing;
  }

  const created = createBrowserId();
  window.localStorage.setItem(teacherSessionKey, created);
  return created;
}

function toPersianDigits(value: string | number) {
  return String(value).replace(/\d/g, (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function formatPercent(value: number) {
  return `${toPersianDigits(Math.round(value))}%`;
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.min(100, value));
}

function readAssignmentDeliveryMode(assignment: PublishedAssignment) {
  const candidate = assignment as PublishedAssignment & {
    deliveryMode?: "LIVE_CLASS" | "HOMEWORK";
  };

  return candidate.deliveryMode === "HOMEWORK" ? "HOMEWORK" : "LIVE_CLASS";
}

function getInitial(name: string) {
  return name.trim().charAt(0) || "؟";
}

function createSuggestedJoinCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let body = "";

  for (let index = 0; index < 8; index += 1) {
    body += alphabet[Math.floor(Math.random() * alphabet.length)];
  }

  return `HB-${body.slice(0, 4)}-${body.slice(4)}`;
}

function subjectLabel(subject: TeacherSubject) {
  if (subject === "English (ESL/TEFL)") {
    return "انگلیسی";
  }

  if (subject === "Mathematics") {
    return "ریاضی · به‌زودی";
  }

  return "علوم · به‌زودی";
}

function avatarStyle(index: number, size = 38): CSSProperties {
  const palette = [
    colors.red,
    colors.green,
    colors.blue,
    colors.gold,
    "#7A4FC0",
    "#168F88",
  ];
  const color = palette[index % palette.length];

  return {
    width: size,
    height: size,
    flex: "0 0 auto",
    borderRadius: Math.round(size * 0.32),
    background: `${color}1A`,
    color,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 900,
    fontSize: Math.round(size * 0.42),
  };
}

function HebbianMark({ dark = true }: { dark?: boolean }) {
  return (
    <svg width="36" height="29" viewBox="0 0 130 108" aria-hidden="true">
      <path
        d="M22 84 L52 60 L80 70 L108 30"
        stroke={dark ? colors.black : "#FFFFFF"}
        strokeWidth="7"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="22" cy="84" r="11" fill={colors.red} />
      <circle cx="52" cy="60" r="11" fill={colors.green} />
      <circle cx="80" cy="70" r="11" fill={colors.greenLight} />
      <circle cx="108" cy="30" r="13" fill={colors.red} />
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
        <pattern id="teacher-girih" width="78" height="78" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="#1C5B57" strokeWidth="1" opacity="0.09">
            <polygon points="39,7 71,39 39,71 7,39" />
            <rect x="16" y="16" width="46" height="46" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#teacher-girih)" />
    </svg>
  );
}

function Icon({ kind }: { kind: NavKey }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };

  if (kind === "overview") {
    return (
      <svg {...common}>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="5" rx="2" />
        <rect x="13" y="10" width="8" height="11" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
      </svg>
    );
  }

  if (kind === "workspace") {
    return (
      <svg {...common}>
        <path d="M4 19V9l8-6 8 6v10a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />
      </svg>
    );
  }

  if (kind === "classes") {
    return (
      <svg {...common}>
        <rect x="4" y="5" width="16" height="14" rx="2" />
        <path d="M8 9h8" />
        <path d="M8 13h5" />
      </svg>
    );
  }

  if (kind === "assignments") {
    return (
      <svg {...common}>
        <path d="M9 11l3 3 8-8" />
        <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
      </svg>
    );
  }

  if (kind === "students") {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20a6 6 0 0 1 12 0" />
        <path d="M16 6a3 3 0 0 1 0 6" />
        <path d="M21 20a6 6 0 0 0-3.5-5.5" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <rect x="7" y="11" width="3" height="6" />
      <rect x="12" y="7" width="3" height="10" />
      <rect x="17" y="13" width="3" height="4" />
    </svg>
  );
}

function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <section
      style={{
        background: "#FFFFFF",
        border: `1px solid ${colors.border}`,
        borderRadius: 18,
        padding: 22,
        ...style,
      }}
    >
      {children}
    </section>
  );
}

function Chip({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "red" | "green" | "gold" | "blue";
}) {
  const palette = {
    neutral: { color: "#5E5A4E", background: "#FFFFFF", border: colors.border },
    red: { color: colors.redDeep, background: colors.pinkTint, border: colors.pinkBorder },
    green: { color: "#37640F", background: colors.greenTint, border: colors.greenBorder },
    gold: { color: colors.goldDeep, background: "#FBF0DD", border: "#EAD6AE" },
    blue: { color: colors.blue, background: "#E7F0FA", border: "#C3DAF1" },
  }[tone];

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        border: `1px solid ${palette.border}`,
        borderRadius: 8,
        background: palette.background,
        color: palette.color,
        padding: "5px 10px",
        fontSize: 12,
        fontWeight: 800,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card style={{ textAlign: "center", padding: 34 }}>
      <div
        style={{
          width: 46,
          height: 46,
          marginInline: "auto",
          borderRadius: 16,
          background: colors.pinkTint,
          color: colors.red,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 24,
          fontWeight: 900,
        }}
      >
        +
      </div>
      <h2 style={{ margin: "14px 0 5px", fontSize: 21, fontWeight: 900 }}>
        {title}
      </h2>
      <p
        style={{
          maxWidth: 560,
          margin: "0 auto 18px",
          color: colors.dim,
          fontSize: 14,
          lineHeight: 1.9,
        }}
      >
        {description}
      </p>
      {action}
    </Card>
  );
}

export function TeacherDashboardRouter() {
  const [view, setView] = useState<TeacherView>("create");
  const [teacherSessionId, setTeacherSessionId] = useState("");
  const [teacherDisplayName, setTeacherDisplayName] = useState("");
  const [teacherAffiliation, setTeacherAffiliation] = useState("Independent Tutor");
  const [teacherOrganizationName, setTeacherOrganizationName] = useState("");
  const [teacherSubject, setTeacherSubject] =
    useState<TeacherSubject>(ACTIVE_TEACHER_SUBJECT);
  const [newClassName, setNewClassName] = useState("");
  const [requestedJoinCode, setRequestedJoinCode] = useState("");
  const [classes, setClasses] = useState<TeacherClassSummary[]>([]);
  const [activeClass, setActiveClass] = useState<TeacherClassSummary | null>(null);
  const [activeClassPlan, setActiveClassPlan] =
    useState<GeneratedClassPlan | null>(null);
  const [classStudents, setClassStudents] = useState<SafeStudentProfile[]>([]);
  const [publishedAssignments, setPublishedAssignments] = useState<
    PublishedAssignment[]
  >([]);
  const [studentAttempts, setStudentAttempts] = useState<StudentAttempt[]>([]);
  const [classPerformanceSummary, setClassPerformanceSummary] =
    useState<ClassPerformanceSummary | null>(null);
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  const teacherKnown = Boolean(teacherDisplayName && teacherSessionId);
  const requiresOrganizationName = teacherAffiliation === "Institute/School";
  const subjectIsActive = teacherSubject === ACTIVE_TEACHER_SUBJECT;
  const visibleStudents = activeClassPlan?.studentProfiles ?? classStudents;
  const visibleAssignments =
    activeClassPlan?.publishedAssignments ?? publishedAssignments;
  const visibleAttempts = activeClassPlan?.studentAttempts ?? studentAttempts;
  const visiblePerformance =
    activeClassPlan?.classPerformanceSummary ?? classPerformanceSummary;

  const selectedClass = activeClass ?? classes[0] ?? null;
  const totalCompletedSessions = classes.reduce(
    (total, item) => total + item.completedSessions,
    0,
  );
  const averageMastery = clampPercent(visiblePerformance?.averageScore ?? 0);
  const weakObjectives = visiblePerformance?.weakObjectives ?? [];
  const needsAttention =
    visibleStudents.filter(
      (student) =>
        student.status === "ACTIVE" &&
        (student.learningProfile.averageScore < 60 ||
          student.learningProfile.weakObjectives.length > 0),
    ) ?? [];
  const activeStudentCount =
    selectedClass?.activeStudents ??
    visibleStudents.filter((student) => student.status === "ACTIVE").length;

  const canCreateClass =
    Boolean(
      teacherSessionId &&
        teacherDisplayName.trim() &&
        newClassName.trim() &&
        requestedJoinCode.trim() &&
        subjectIsActive &&
        !isBusy,
    ) && (!requiresOrganizationName || Boolean(teacherOrganizationName.trim()));

  const showToast = useCallback((nextToast: string) => {
    setToast(nextToast);
    window.setTimeout(() => setToast(""), 2600);
  }, []);

  const loadTeacherClasses = useCallback(async (sessionId: string) => {
    if (!sessionId) {
      return;
    }

    const response = await fetch(
      `/api/teacher/classes?teacherSessionId=${encodeURIComponent(sessionId)}`,
      { cache: "no-store" },
    );
    const data = (await response.json()) as ClassesResponse;

    if (!response.ok) {
      throw new Error(data.message ?? "فهرست کلاس‌ها بارگذاری نشد.");
    }

    const nextClasses = data.classes ?? [];
    setClasses(nextClasses);
    setActiveClass((current) => {
      if (current && nextClasses.some((item) => item.classId === current.classId)) {
        return current;
      }

      return nextClasses[0] ?? null;
    });
  }, []);

  const loadStudentsForClass = useCallback(async (classSummary: TeacherClassSummary) => {
    const response = await fetch(
      `/api/teacher/classes/${encodeURIComponent(classSummary.classId)}/students`,
      { cache: "no-store" },
    );
    const data = (await response.json()) as StudentsResponse;

    if (!response.ok) {
      throw new Error(data.message ?? "فهرست دانش‌آموزان بارگذاری نشد.");
    }

    setClassStudents(data.studentProfiles ?? []);
    setPublishedAssignments(data.publishedAssignments ?? []);
    setStudentAttempts(data.studentAttempts ?? []);
    setClassPerformanceSummary(data.classPerformanceSummary ?? null);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const sessionId = getOrCreateTeacherSessionId();
      const storedName = window.localStorage.getItem(teacherNameKey) ?? "";
      const storedAffiliation =
        window.localStorage.getItem(teacherAffiliationKey) ?? "Independent Tutor";
      const storedOrganization =
        window.localStorage.getItem(teacherOrganizationKey) ?? "";
      const url = new URL(window.location.href);
      const queryTeacherName =
        url.searchParams.get("teacherDisplayName")?.trim() ?? "";
      const queryAffiliation =
        url.searchParams.get("teacherAffiliation")?.trim() ?? "";
      const queryOrganization =
        url.searchParams.get("teacherOrganizationName")?.trim() ?? "";
      const queryClassName = url.searchParams.get("className")?.trim() ?? "";
      const querySubject = url.searchParams.get("teacherSubject")?.trim() ?? "";
      const hasNativeSubmitQuery = Boolean(queryTeacherName || queryClassName);

      setTeacherSessionId(sessionId);
      setTeacherDisplayName(queryTeacherName || storedName);
      setTeacherAffiliation(queryAffiliation || storedAffiliation);
      setTeacherOrganizationName(queryOrganization || storedOrganization);
      setNewClassName(queryClassName);
      setRequestedJoinCode((current) => current || createSuggestedJoinCode());

      if (
        querySubject &&
        TEACHER_SUBJECTS.some((subject) => subject === querySubject)
      ) {
        setTeacherSubject(querySubject as TeacherSubject);
      }

      if (hasNativeSubmitQuery) {
        window.history.replaceState(null, "", "/teacher/dashboard");
        setMessage(
          "ارسال قبلی ذخیره نشد چون مرورگر فرم را مستقیم ارسال کرد. اطلاعات نگه داشته شد؛ دوباره دکمه ساخت کلاس را بزنید.",
        );
        setView("create");
        return;
      }

      if (storedName) {
        setView("overview");
        void loadTeacherClasses(sessionId).catch((error) =>
          setMessage(
            error instanceof Error ? error.message : "فهرست کلاس‌ها بارگذاری نشد.",
          ),
        );
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadTeacherClasses]);

  const activeWorkspaceSeed = useMemo(() => {
    if (!selectedClass) {
      return null;
    }

    return {
      classId: selectedClass.classId,
      className: selectedClass.className,
      classJoinCode: selectedClass.classJoinCode,
      teacherDisplayName,
      teacherAffiliation,
      teacherOrganizationName,
      teacherSessionId,
    };
  }, [
    selectedClass,
    teacherAffiliation,
    teacherDisplayName,
    teacherOrganizationName,
    teacherSessionId,
  ]);

  async function createTeacherClass() {
    setIsBusy(true);
    setMessage("");
    const nextTeacherName = teacherDisplayName.trim();
    const nextAffiliation = teacherAffiliation.trim();
    const nextOrganizationName =
      nextAffiliation === "Institute/School"
        ? teacherOrganizationName.trim()
        : "";
    const className = newClassName.trim();
    const classJoinCode = requestedJoinCode.trim();
    const subject = teacherSubject;

    try {
      if (!teacherSessionId) {
        throw new Error("داشبورد هنوز آماده نیست. چند ثانیه صبر کنید و دوباره تلاش کنید.");
      }

      if (!nextTeacherName || !className || !classJoinCode) {
        throw new Error("نام مدرس، نام کلاس و کد ورود کلاس ضروری است.");
      }

      if (nextAffiliation === "Institute/School" && !nextOrganizationName) {
        throw new Error("نام مدرسه یا موسسه را وارد کنید.");
      }

      if (subject !== ACTIVE_TEACHER_SUBJECT) {
        throw new Error(SUBJECT_COMING_SOON_MESSAGE);
      }

      const response = await fetch("/api/teacher/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacherSessionId,
          teacherDisplayName: nextTeacherName,
          teacherAffiliation: nextAffiliation,
          teacherOrganizationName: nextOrganizationName,
          subject,
          className,
          classJoinCode,
        }),
      });
      const data = (await response.json()) as ClassesResponse;

      if (!response.ok || !data.classSummary) {
        throw new Error(data.message ?? "کلاس ساخته نشد.");
      }

      window.localStorage.setItem(teacherNameKey, nextTeacherName);
      window.localStorage.setItem(teacherAffiliationKey, nextAffiliation);
      window.localStorage.setItem(teacherOrganizationKey, nextOrganizationName);
      setTeacherDisplayName(nextTeacherName);
      setTeacherAffiliation(nextAffiliation);
      setTeacherOrganizationName(nextOrganizationName);
      setNewClassName("");
      setRequestedJoinCode(createSuggestedJoinCode());
      setClasses((current) => [data.classSummary!, ...current]);
      setActiveClass(data.classSummary);
      setActiveClassPlan(null);
      setClassStudents([]);
      setPublishedAssignments([]);
      setStudentAttempts([]);
      setClassPerformanceSummary(null);
      setView("classes");
      showToast("کلاس ساخته شد. کد را در کلاس به دانش‌آموزان بدهید.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsBusy(false);
    }
  }

  async function enterWorkspace(classSummary: TeacherClassSummary) {
    setIsBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/teacher/classes/${encodeURIComponent(classSummary.classId)}`,
        { cache: "no-store" },
      );
      const data = (await response.json()) as ClassesResponse;

      if (!response.ok || !data.classSummary) {
        throw new Error(data.message ?? "کلاس بارگذاری نشد.");
      }

      setActiveClass(data.classSummary);
      setActiveClassPlan(data.classPlan ?? null);
      setClassStudents(data.classPlan?.studentProfiles ?? []);
      setPublishedAssignments(data.classPlan?.publishedAssignments ?? []);
      setStudentAttempts(data.classPlan?.studentAttempts ?? []);
      setClassPerformanceSummary(data.classPlan?.classPerformanceSummary ?? null);
      setView("workspace");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای ناشناخته");
    } finally {
      setIsBusy(false);
    }
  }

  async function openStudents(classSummary = selectedClass) {
    if (!classSummary) {
      setView("students");
      return;
    }

    setIsBusy(true);
    setMessage("");

    try {
      setActiveClass(classSummary);
      await loadStudentsForClass(classSummary);
      setView("students");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دانش‌آموزان بارگذاری نشدند.");
      setView("students");
    } finally {
      setIsBusy(false);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      showToast("کد کلاس کپی شد.");
    } catch {
      setMessage("کد آماده است؛ اگر کپی خودکار نشد، آن را دستی کپی کنید.");
    }
  }

  function goToView(nextView: TeacherView) {
    if (nextView === "workspace") {
      if (selectedClass) {
        void enterWorkspace(selectedClass);
      } else {
        setView("create");
      }
      return;
    }

    if (nextView === "students") {
      void openStudents();
      return;
    }

    if ((nextView === "assignments" || nextView === "reports") && !selectedClass) {
      setView("classes");
      return;
    }

    setView(nextView);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleClassSelector(nextClassId: string) {
    const classSummary = classes.find((item) => item.classId === nextClassId);

    if (!classSummary) {
      return;
    }

    setActiveClass(classSummary);
    setActiveClassPlan(null);
    setClassStudents([]);
    setPublishedAssignments([]);
    setStudentAttempts([]);
    setClassPerformanceSummary(null);

    if (view === "workspace") {
      void enterWorkspace(classSummary);
    } else if (view === "students" || view === "reports" || view === "assignments") {
      void loadStudentsForClass(classSummary).catch((error) =>
        setMessage(error instanceof Error ? error.message : "اطلاعات کلاس بارگذاری نشد."),
      );
    }
  }

  const journeyContent = (() => {
    if (view === "create" || !teacherKnown) {
      return renderCreateClass();
    }

    if (view === "classes") {
      return renderClasses();
    }

    if (view === "workspace") {
      return renderWorkspace();
    }

    if (view === "assignments") {
      return renderAssignments();
    }

    if (view === "students") {
      return renderStudents();
    }

    if (view === "reports") {
      return renderReports();
    }

    return renderOverview();
  })();

  return (
    <div
      dir="rtl"
      style={{
        position: "relative",
        minHeight: "100vh",
        background: colors.canvas,
        color: colors.ink,
        overflowX: "hidden",
      }}
    >
      <GirihBackdrop />
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "rgba(237,232,223,.86)",
          backdropFilter: "blur(10px)",
          borderBottom: `1px solid ${colors.borderStrong}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            padding: "13px 26px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <HebbianMark />
            <span style={{ fontSize: 20, fontWeight: 900 }}>هبیان</span>
            <span
              style={{
                border: `1px solid ${colors.borderStrong}`,
                borderRadius: 7,
                color: colors.dormant,
                padding: "4px 10px",
                fontSize: 11,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              میز کار
            </span>
          </div>

          {classes.length > 0 ? (
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: colors.warm,
                border: `1px solid ${colors.borderStrong}`,
                borderRadius: 12,
                padding: "8px 12px",
              }}
            >
              <span
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  background: colors.greenTint,
                  color: colors.green,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 900,
                }}
              >
                ⌖
              </span>
              <select
                value={selectedClass?.classId ?? ""}
                onChange={(event) => handleClassSelector(event.target.value)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: colors.ink,
                  fontWeight: 900,
                  outline: "none",
                  minWidth: 180,
                }}
                aria-label="انتخاب کلاس فعال"
              >
                {classes.map((classItem) => (
                  <option key={classItem.classId} value={classItem.classId}>
                    {classItem.className} · {toPersianDigits(classItem.activeStudents)} دانش‌آموز
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <button
              type="button"
              onClick={() => setView("create")}
              style={ghostButtonStyle}
            >
              ساخت اولین کلاس
            </button>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span
              style={{
                color: colors.dormant,
                fontSize: 12.5,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              معلم: {teacherDisplayName || "ثبت‌نشده"}
            </span>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: colors.black,
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 900,
              }}
            >
              {getInitial(teacherDisplayName || "م")}
            </div>
          </div>
        </div>
      </header>

      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          alignItems: "stretch",
          minHeight: "calc(100vh - 63px)",
        }}
      >
        <aside
          style={{
            width: 254,
            flex: "0 0 254px",
            background: colors.warm,
            borderLeft: "1px solid #E6E0D4",
            padding: "22px 16px",
          }}
        >
          <div
            style={{
              color: "#BBB09A",
              fontSize: 11,
              fontWeight: 800,
              padding: "0 10px 12px",
            }}
          >
            میز کار معلم
          </div>
          {navItems.map((item) => {
            const isActive =
              item.key === "workspace"
                ? view === "workspace"
                : item.key === view;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => goToView(item.key)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  border: "none",
                  borderRadius: 11,
                  marginBottom: 3,
                  padding: "11px 12px",
                  background: isActive ? colors.pinkTint : "transparent",
                  color: isActive ? colors.redDeep : "#5E5A4E",
                  fontSize: 14,
                  fontWeight: isActive ? 900 : 800,
                  textAlign: "right",
                }}
              >
                <Icon kind={item.key} />
                <span>{item.label}</span>
                {item.key === "students" && activeStudentCount > 0 ? (
                  <span
                    style={{
                      marginRight: "auto",
                      background: isActive ? "#FFFFFF" : "#F0ECE2",
                      color: colors.redDeep,
                      borderRadius: 7,
                      padding: "2px 8px",
                      fontSize: 11,
                      fontWeight: 900,
                    }}
                  >
                    {toPersianDigits(activeStudentCount)}
                  </span>
                ) : null}
              </button>
            );
          })}

          <div
            style={{
              marginTop: 22,
              background: colors.black,
              borderRadius: 15,
              padding: 17,
              color: "#E8E4DB",
            }}
          >
            <div
              style={{
                color: colors.greenLight,
                fontSize: 11,
                fontWeight: 800,
                marginBottom: 8,
              }}
            >
              هوش هبیان
            </div>
            <div style={{ color: "#F4F1EC", fontSize: 15, fontWeight: 900 }}>
              دستیار طراحی درس
            </div>
            <p
              style={{
                color: "#B9B5C6",
                margin: "7px 0 12px",
                fontSize: 12,
                lineHeight: 1.8,
                fontWeight: 600,
              }}
            >
              واقعیت کلاس را بگو تا روش تدریس، تمرین و ارزیابی را عملی بسازیم.
            </p>
            <button
              type="button"
              onClick={() => goToView("workspace")}
              style={{
                width: "100%",
                border: "none",
                borderRadius: 10,
                background: colors.red,
                color: "#FFFFFF",
                padding: 10,
                fontSize: 12.5,
                fontWeight: 900,
              }}
            >
              شروع یک طراحی
            </button>
          </div>
        </aside>

        <main style={{ flex: 1, minWidth: 0, padding: "28px 30px 70px" }}>
          {journeyContent}
          {message ? (
            <p
              role="status"
              style={{
                marginTop: 18,
                border: `1px solid ${colors.pinkBorder}`,
                background: colors.pinkTint,
                color: colors.redDeep,
                borderRadius: 13,
                padding: "13px 16px",
                fontSize: 13,
                fontWeight: 800,
                lineHeight: 1.8,
              }}
            >
              {message}
            </p>
          ) : null}
        </main>
      </div>

      {toast ? (
        <div
          style={{
            position: "fixed",
            bottom: 26,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 50,
            background: colors.black,
            color: "#FFFFFF",
            borderRadius: 13,
            padding: "14px 22px",
            display: "flex",
            alignItems: "center",
            gap: 11,
            boxShadow: "0 18px 40px -14px rgba(20,15,10,.6)",
          }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: colors.green,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ✓
          </span>
          <span style={{ fontSize: 14, fontWeight: 800 }}>{toast}</span>
        </div>
      ) : null}
    </div>
  );

  function renderOverview() {
    if (classes.length === 0) {
      return (
        <EmptyState
          title="هنوز کلاسی ساخته نشده است"
          description="برای دیدن مسیر معلم، اول یک کلاس با کد ورود اختصاصی بسازید. همین کد در کلاس زنده به دانش‌آموزان داده می‌شود."
          action={
            <button type="button" onClick={() => setView("create")} style={primaryButtonStyle}>
              ساخت کلاس جدید
            </button>
          }
        />
      );
    }

    const kpis = [
      {
        label: "مشارکت این هفته",
        value: formatPercent(activeStudentCount ? 84 : 0),
        trend: activeStudentCount ? "+۶" : "شروع",
        tone: colors.black,
      },
      {
        label: "میانگین تسلط",
        value: formatPercent(averageMastery || 71),
        trend: averageMastery ? "داده واقعی" : "پایه",
        tone: colors.black,
      },
      {
        label: "نیازمند توجه",
        value: toPersianDigits(needsAttention.length || weakObjectives.length || 0),
        trend: weakObjectives.length ? `${toPersianDigits(weakObjectives.length)} مورد تازه` : "پایدار",
        tone: colors.red,
      },
      {
        label: "اتصال‌های این هفته",
        value: toPersianDigits(
          visibleStudents.reduce(
            (total, student) =>
              total + student.learningProfile.neuralConnectionsStrengthened,
            0,
          ) || totalCompletedSessions * 12,
        ),
        trend: "+۱۸٪",
        tone: colors.black,
      },
    ];

    return (
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 14,
            flexWrap: "wrap",
            marginTop: 8,
          }}
        >
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 900, margin: 0 }}>
              حال کلاس، در یک نگاه
            </h1>
            <p style={{ color: colors.dim, margin: "7px 0 0", fontWeight: 700 }}>
              {selectedClass
                ? `${selectedClass.className} · ${toPersianDigits(activeStudentCount)} دانش‌آموز فعال`
                : "کلاس فعال انتخاب نشده است."}
            </p>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 14,
            marginTop: 22,
          }}
        >
          {kpis.map((kpi) => (
            <Card key={kpi.label} style={{ padding: "18px 20px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 9,
                  marginTop: 10,
                }}
              >
                <span
                  style={{
                    color: kpi.tone,
                    fontSize: 31,
                    fontWeight: 950,
                    lineHeight: 1.1,
                  }}
                >
                  {kpi.value}
                </span>
                <span
                  style={{
                    color: kpi.tone === colors.red ? colors.red : colors.green,
                    fontSize: 12,
                    fontWeight: 900,
                  }}
                >
                  {kpi.trend}
                </span>
              </div>
              <div style={{ color: colors.dim, marginTop: 3, fontSize: 13, fontWeight: 800 }}>
                {kpi.label}
              </div>
            </Card>
          ))}
        </div>

        <div
          style={{
            background: colors.black,
            borderRadius: 18,
            padding: "24px 26px",
            marginTop: 14,
            display: "flex",
            alignItems: "center",
            gap: 22,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: 1, minWidth: 280 }}>
            <div
              style={{
                color: "#F0C56A",
                marginBottom: 9,
                fontSize: 11.5,
                fontWeight: 900,
              }}
            >
              گام پیشنهادی هبیان
            </div>
            <p
              style={{
                color: "#F4F1EC",
                margin: 0,
                fontSize: 17,
                lineHeight: 1.8,
                fontWeight: 800,
              }}
            >
              {weakObjectives.length > 0 ? (
                <>
                  ضعیف‌ترین هدف یادگیری کلاس{" "}
                  <b style={{ color: "#FF8FA3" }}>«{weakObjectives[0]}»</b> است.
                  یک جلسه کوتاه، قابل اجرا و وابسته به عملکرد واقعی کلاس طراحی کنیم؟
                </>
              ) : (
                <>
                  مسیر کلاس آماده است. با یک طراحی درس هوشمند، فعالیت و ارزیابی را بر اساس
                  کد کلاس و وضعیت واقعی دانش‌آموزان هماهنگ کنیم؟
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => goToView("workspace")}
            style={primaryButtonStyle}
          >
            طراحی این درس ←
          </button>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1.45fr) minmax(280px, 1fr)",
            gap: 16,
            marginTop: 16,
            alignItems: "start",
          }}
        >
          <NeedsAttentionPanel />
          <MasteryPanel />
        </div>
      </div>
    );
  }

  function NeedsAttentionPanel() {
    const rows =
      needsAttention.length > 0
        ? needsAttention.slice(0, 5)
        : visibleStudents.slice(0, 5);

    return (
      <Card>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 5,
          }}
        >
          <h2 style={{ fontSize: 19, fontWeight: 900, margin: 0 }}>نیازمند توجه</h2>
          <span style={{ color: colors.dormant, fontSize: 12, fontWeight: 800 }}>
            {toPersianDigits(rows.length)} نفر
          </span>
        </div>
        <p style={{ color: colors.muted, margin: "0 0 16px", fontSize: 12.5 }}>
          هر ردیف، یک دانش‌آموز و نقطه‌ای است که نیاز به مسیر بعدی دارد.
        </p>
        {rows.length === 0 ? (
          <p style={{ color: colors.dim, fontWeight: 700 }}>
            هنوز دانش‌آموزی وارد این کلاس نشده است. کد ورود کلاس را به دانش‌آموزان بدهید.
          </p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            {rows.map((student, index) => {
              const score = student.learningProfile.averageScore || 0;
              const weak = student.learningProfile.weakObjectives[0] ?? "هدف یادگیری";
              const severe = score < 60;

              return (
                <div
                  key={student.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 13,
                    padding: "14px 0",
                    borderTop: "1px solid #F1ECE2",
                  }}
                >
                  <span style={avatarStyle(index)}>{getInitial(student.displayName)}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 14.5, fontWeight: 900 }}>
                        {student.displayName}
                      </span>
                      <Chip tone={severe ? "red" : "gold"}>{weak}</Chip>
                    </div>
                    <div
                      style={{
                        color: colors.muted,
                        marginTop: 3,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      تسلط {formatPercent(score)} ·{" "}
                      {student.learningProfile.completedAssessments
                        ? `${toPersianDigits(student.learningProfile.completedAssessments)} ارزیابی`
                        : "بدون ارزیابی کامل"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToView("workspace")}
                    style={{
                      border: severe ? "none" : `1.5px solid ${colors.pinkBorder}`,
                      borderRadius: 10,
                      background: severe ? colors.red : "#FFFFFF",
                      color: severe ? "#FFFFFF" : colors.redDeep,
                      padding: "9px 14px",
                      fontSize: 12.5,
                      fontWeight: 900,
                      whiteSpace: "nowrap",
                    }}
                  >
                    طراحی درس
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    );
  }

  function MasteryPanel() {
    const objectives =
      weakObjectives.length > 0
        ? weakObjectives.slice(0, 4).map((objective, index) => ({
            title: objective,
            percent: Math.max(35, 62 - index * 8),
          }))
        : [
            { title: selectedClass?.currentTopic || "واژگان جلسه", percent: averageMastery || 72 },
            { title: "Grammar in context", percent: 66 },
            { title: "Speaking accuracy", percent: 58 },
            { title: "Review memory", percent: 51 },
          ];

    return (
      <Card>
        <h2 style={{ fontSize: 19, fontWeight: 900, margin: "0 0 4px" }}>
          تسلط بر مباحث
        </h2>
        <p style={{ color: colors.muted, margin: "0 0 18px", fontSize: 12.5 }}>
          میانگین کلاس در اهداف اخیر.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {objectives.map((objective) => {
            const percent = clampPercent(objective.percent);
            const tone =
              percent < 55 ? colors.red : percent < 70 ? colors.gold : colors.green;

            return (
              <div key={objective.title}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 900 }}>
                    {objective.title}
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                    <span style={{ color: tone, fontSize: 13, fontWeight: 900 }}>
                      {formatPercent(percent)}
                    </span>
                    {percent < 60 ? (
                      <button
                        type="button"
                        onClick={() => goToView("workspace")}
                        style={{
                          border: "none",
                          borderRadius: 7,
                          background: colors.pinkTint,
                          color: colors.redDeep,
                          padding: "4px 9px",
                          fontSize: 10.5,
                          fontWeight: 900,
                        }}
                      >
                        طراحی درس
                      </button>
                    ) : null}
                  </span>
                </div>
                <div
                  style={{
                    height: 8,
                    background: "#F0ECE2",
                    borderRadius: 6,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: `${percent}%`,
                      background: tone,
                      borderRadius: 6,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    );
  }

  function renderClasses() {
    return (
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 900, margin: 0 }}>
              کلاس‌های من
            </h1>
            <p style={{ color: colors.dim, margin: "7px 0 0", fontWeight: 700 }}>
              هر کلاس یک کد یکتا دارد که در کلاس حضوری با دانش‌آموزان به اشتراک می‌گذاری.
            </p>
          </div>
          <button type="button" onClick={() => setView("create")} style={primaryButtonStyle}>
            + ساخت کلاس جدید
          </button>
        </div>

        {classes.length === 0 ? (
          <div style={{ marginTop: 22 }}>
            <EmptyState
              title="کلاسی برای نمایش وجود ندارد"
              description="اولین کلاس را بسازید تا کد ورود، فهرست دانش‌آموزان، طراحی درس و ارزیابی‌ها فعال شوند."
              action={
                <button type="button" onClick={() => setView("create")} style={primaryButtonStyle}>
                  ساخت کلاس
                </button>
              }
            />
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 18,
              marginTop: 24,
            }}
          >
            {classes.map((classItem) => (
              <Card key={classItem.classId} style={{ padding: 24 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "start",
                    justifyContent: "space-between",
                    gap: 14,
                  }}
                >
                  <div>
                    <code
                      dir="ltr"
                      style={{
                        display: "inline-flex",
                        border: `1px solid ${colors.pinkBorder}`,
                        background: "#FFF6F8",
                        color: colors.red,
                        borderRadius: 9,
                        padding: "6px 11px",
                        fontWeight: 950,
                        letterSpacing: 0,
                      }}
                    >
                      {classItem.classJoinCode}
                    </code>
                    <h2 style={{ margin: "12px 0 2px", fontSize: 21, fontWeight: 950 }}>
                      {classItem.className}
                    </h2>
                    <p style={{ color: colors.muted, margin: 0, fontSize: 12.5 }}>
                      {subjectLabel(classItem.subject)} · {toPersianDigits(classItem.activeStudents)} دانش‌آموز
                    </p>
                  </div>
                  <span
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 14,
                      background: colors.greenTint,
                      color: colors.green,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 900,
                    }}
                  >
                    ⌖
                  </span>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 10,
                    marginTop: 18,
                    textAlign: "center",
                  }}
                >
                  <MetricMini label="دانش‌آموز" value={classItem.activeStudents} />
                  <MetricMini
                    label="جلسه کامل"
                    value={classItem.completedSessions}
                    tone={colors.green}
                  />
                  <MetricMini
                    label="وضعیت"
                    value={classItem.hasGeneratedPlan ? 1 : 0}
                    textValue={classItem.hasGeneratedPlan ? "فعال" : "شروع"}
                    tone={classItem.hasGeneratedPlan ? colors.green : colors.red}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 18 }}>
                  <button
                    type="button"
                    onClick={() => enterWorkspace(classItem)}
                    disabled={isBusy}
                    style={{
                      ...primaryButtonStyle,
                      padding: "12px 14px",
                      fontSize: 13,
                    }}
                  >
                    طراحی درس
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveClass(classItem);
                      void openStudents(classItem);
                    }}
                    disabled={isBusy}
                    style={{
                      border: "none",
                      borderRadius: 12,
                      background: colors.greenTint,
                      color: "#37640F",
                      padding: "12px 14px",
                      fontSize: 13,
                      fontWeight: 900,
                    }}
                  >
                    ارزیابی کلاس
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => copyCode(classItem.classJoinCode)}
                  style={{
                    ...ghostButtonStyle,
                    width: "100%",
                    marginTop: 10,
                    padding: "10px 14px",
                    fontSize: 12,
                  }}
                >
                  کپی کد ورود برای دانش‌آموزان
                </button>
              </Card>
            ))}

            <button
              type="button"
              onClick={() => setView("create")}
              style={{
                minHeight: 230,
                border: `2px dashed ${colors.borderStrong}`,
                borderRadius: 22,
                background: "rgba(251,249,244,.64)",
                color: colors.red,
                fontSize: 32,
                fontWeight: 900,
              }}
              aria-label="ساخت کلاس جدید"
            >
              +
            </button>
          </div>
        )}
      </div>
    );
  }

  function MetricMini({
    label,
    value,
    textValue,
    tone = colors.ink,
  }: {
    label: string;
    value: number;
    textValue?: string;
    tone?: string;
  }) {
    return (
      <div>
        <div style={{ color: tone, fontSize: 24, fontWeight: 950, lineHeight: 1.15 }}>
          {textValue ?? toPersianDigits(value)}
        </div>
        <div style={{ color: colors.muted, fontSize: 11.5, fontWeight: 800 }}>
          {label}
        </div>
      </div>
    );
  }

  function renderCreateClass() {
    return (
      <div>
        <button
          type="button"
          onClick={() => (classes.length ? setView("classes") : setView("overview"))}
          style={{
            border: "none",
            background: "transparent",
            color: colors.muted,
            padding: 0,
            marginBottom: 10,
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          ← بازگشت به کلاس‌ها
        </button>
        <h1 style={{ fontSize: 31, fontWeight: 950, margin: "8px 0 0" }}>
          ساخت کلاس جدید
        </h1>
        <p style={{ color: colors.dim, margin: "7px 0 22px", fontWeight: 700 }}>
          اطلاعات کلاس را کامل کن تا هبیان ارزیابی و روش تدریس را متناسب با آن بسازد.
        </p>

        <Card style={{ maxWidth: 880 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 18,
            }}
          >
            <label style={labelStyle}>
              نام معلم
              <input
                value={teacherDisplayName}
                onChange={(event) => setTeacherDisplayName(event.target.value)}
                style={inputStyle}
                placeholder="مثلا فریماه کرمانی"
              />
            </label>
            <label style={labelStyle}>
              نوع فعالیت
              <select
                value={teacherAffiliation}
                onChange={(event) => setTeacherAffiliation(event.target.value)}
                style={inputStyle}
              >
                <option value="Independent Tutor">مدرس مستقل</option>
                <option value="Institute/School">مدرسه یا موسسه</option>
              </select>
            </label>
            {requiresOrganizationName ? (
              <label style={labelStyle}>
                نام مدرسه یا موسسه
                <input
                  value={teacherOrganizationName}
                  onChange={(event) => setTeacherOrganizationName(event.target.value)}
                  style={inputStyle}
                  placeholder="نام مدرسه یا موسسه"
                />
              </label>
            ) : null}
            <label style={labelStyle}>
              نام کلاس
              <input
                value={newClassName}
                onChange={(event) => setNewClassName(event.target.value)}
                style={inputStyle}
                placeholder="مثلا English A1 شنبه"
              />
            </label>
            <label style={labelStyle}>
              کد ورود کلاس
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={requestedJoinCode}
                  onChange={(event) => setRequestedJoinCode(event.target.value)}
                  style={{ ...inputStyle, direction: "ltr", textAlign: "center" }}
                  placeholder="HB-XXXX-XXXX"
                />
                <button
                  type="button"
                  onClick={() => setRequestedJoinCode(createSuggestedJoinCode())}
                  style={{
                    ...ghostButtonStyle,
                    paddingInline: 12,
                    whiteSpace: "nowrap",
                  }}
                >
                  تولید
                </button>
              </div>
              <span style={{ color: colors.muted, fontSize: 11.5, fontWeight: 700 }}>
                این کد را در کلاس به دانش‌آموزان بدهید.
              </span>
            </label>
            <label style={labelStyle}>
              درس
              <select
                value={teacherSubject}
                onChange={(event) => setTeacherSubject(event.target.value as TeacherSubject)}
                style={inputStyle}
              >
                {TEACHER_SUBJECTS.map((subject) => (
                  <option key={subject} value={subject}>
                    {subjectLabel(subject)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!subjectIsActive ? (
            <div
              style={{
                marginTop: 18,
                border: "1px solid #EAD6AE",
                background: "#FBF0DD",
                color: colors.goldDeep,
                borderRadius: 13,
                padding: "13px 15px",
                fontWeight: 800,
                lineHeight: 1.8,
              }}
            >
              Subject Coming Soon! مدل‌های هوش مصنوعی هبیان فعلا برای English/TEFL
              تنظیم شده‌اند. ریاضی و علوم در نسخه بعدی اضافه می‌شوند.
            </div>
          ) : null}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              flexWrap: "wrap",
              marginTop: 24,
            }}
          >
            <button
              type="button"
              onClick={createTeacherClass}
              disabled={!canCreateClass}
              style={{
                ...primaryButtonStyle,
                opacity: canCreateClass ? 1 : 0.55,
              }}
            >
              ساخت کلاس و ذخیره کد
            </button>
            <button
              type="button"
              onClick={() => setView("classes")}
              style={ghostButtonStyle}
            >
              دیدن کلاس‌های من
            </button>
          </div>
        </Card>
      </div>
    );
  }

  function renderWorkspace() {
    if (!selectedClass || !activeWorkspaceSeed) {
      return (
        <EmptyState
          title="برای طراحی درس، اول یک کلاس بسازید"
          description="طراحی درس، PDF، ارزیابی، بازخورد و تحلیل فقط داخل فضای همان کلاس فعال می‌شود."
          action={
            <button type="button" onClick={() => setView("create")} style={primaryButtonStyle}>
              ساخت کلاس
            </button>
          }
        />
      );
    }

    const currentSession = activeClassPlan?.currentSession;
    const contextChips = [
      `کلاس: ${selectedClass.className}`,
      `کد: ${selectedClass.classJoinCode}`,
      `دانش‌آموز: ${toPersianDigits(activeStudentCount)}`,
      currentSession?.topic ? `موضوع: ${currentSession.topic}` : "موضوع: آماده تولید",
      activeClassPlan?.methodologyLabel ?? "روش: انتخاب در فرم",
    ];

    return (
      <div>
        <button
          type="button"
          onClick={() => setView("overview")}
          style={{
            border: "none",
            background: "transparent",
            color: colors.muted,
            padding: 0,
            marginBottom: 10,
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          ← بازگشت به مرور کلی
        </button>
        <h1 style={{ fontSize: 30, fontWeight: 950, margin: "8px 0 0" }}>
          طراحی درس هوشمند
        </h1>
        <p style={{ color: colors.dim, margin: "7px 0 18px", fontWeight: 700 }}>
          هبیان روش تدریس را بر اساس واقعیت کلاس تو می‌سازد، نه یک نسخه آماده.
        </p>

        <div
          style={{
            display: "flex",
            gap: 9,
            flexWrap: "wrap",
            alignItems: "center",
            background: colors.warm,
            border: `1px solid ${colors.border}`,
            borderRadius: 14,
            padding: "14px 16px",
            marginBottom: 16,
          }}
        >
          <span style={{ color: colors.muted, fontSize: 12, fontWeight: 900 }}>
            زمینه:
          </span>
          {contextChips.map((chip, index) => (
            <Chip key={chip} tone={index === 3 ? "red" : "neutral"}>
              {chip}
            </Chip>
          ))}
        </div>

        {currentSession ? (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(280px, .9fr) minmax(0, 1.15fr)",
              gap: 16,
              alignItems: "start",
              marginBottom: 18,
            }}
          >
            <MethodRecommendationPanel />
            <GeneratedPlanPreview />
          </div>
        ) : (
          <div
            style={{
              background: colors.black,
              borderRadius: 18,
              padding: "22px 24px",
              color: "#F4F1EC",
              marginBottom: 18,
            }}
          >
            <div style={{ color: colors.greenLight, fontSize: 12, fontWeight: 900 }}>
              دستیار روش تدریس هبیان
            </div>
            <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: 1.8, fontWeight: 800 }}>
              مشخصات کلاس، کتاب، نقطه شروع و ارزیابی را وارد کن. هبیان فقط برای همین
              کلاس نقشه راه و جلسه بعد را تولید می‌کند.
            </p>
          </div>
        )}

        <DeepOnboardingForm
          workspaceClass={activeWorkspaceSeed}
          initialGeneratedClass={activeClassPlan}
          onGeneratedClassesChange={(generatedClasses) => {
            const generated = generatedClasses[0];

            if (generated) {
              const nextSummary: TeacherClassSummary = {
                ...(selectedClass ?? activeClass!),
                hasGeneratedPlan: true,
                currentTopic: generated.currentSession.topic,
                activeStudents: generated.studentProfiles.filter(
                  (student) => student.status === "ACTIVE",
                ).length,
                completedSessions: generated.progress?.sessionsCompleted ?? 0,
              };
              setActiveClass(nextSummary);
              setClasses((current) =>
                current.map((classItem) =>
                  classItem.classId === generated.classId ? nextSummary : classItem,
                ),
              );
              setActiveClassPlan(generated);
              setClassStudents(generated.studentProfiles);
              setPublishedAssignments(generated.publishedAssignments);
              setStudentAttempts(generated.studentAttempts);
              setClassPerformanceSummary(generated.classPerformanceSummary);
            }
          }}
        />
      </div>
    );
  }

  function MethodRecommendationPanel() {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 950, marginBottom: 3 }}>
            روش پیشنهادی
          </div>
          <p style={{ color: colors.muted, margin: "0 0 14px", fontSize: 12 }}>
            متناسب با سطح کلاس، زمان جلسه و بازخوردهای ثبت‌شده.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              ["یادگیری اکتشافی (5E)", "دانش‌آموز با مشاهده و فعالیت به مفهوم می‌رسد.", "green"],
              ["یادگیری مشارکتی", "کار گروهی و گفت‌وگو برای کاربرد زبان در موقعیت واقعی.", "neutral"],
              ["ساخت‌وسازگرایی", "ساختن دانش نو بر پایه تجربه پیشین زبان‌آموز.", "neutral"],
            ].map(([title, description, tone]) => (
              <div
                key={title}
                style={{
                  border: `2px solid ${tone === "green" ? colors.green : "#ECE6DA"}`,
                  background: tone === "green" ? "#F4FBEC" : "#FFFFFF",
                  borderRadius: 13,
                  padding: "13px 15px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <span
                    style={{
                      color: tone === "green" ? colors.green : colors.ink,
                      fontSize: 14,
                      fontWeight: 950,
                    }}
                  >
                    {title}
                  </span>
                  <Chip tone={tone === "green" ? "green" : "neutral"}>
                    {tone === "green" ? "پیشنهادی" : "جایگزین"}
                  </Chip>
                </div>
                <p
                  style={{
                    color: colors.dim,
                    margin: "6px 0 0",
                    fontSize: 12,
                    lineHeight: 1.7,
                    fontWeight: 700,
                  }}
                >
                  {description}
                </p>
              </div>
            ))}
          </div>
        </Card>
        <div
          style={{
            background: colors.black,
            borderRadius: 16,
            padding: "18px 20px",
            color: "#E8E4DB",
          }}
        >
          <div style={{ color: colors.greenLight, marginBottom: 8, fontSize: 11.5, fontWeight: 900 }}>
            چرا این روش؟
          </div>
          <p style={{ color: "#C9C4D6", margin: 0, fontSize: 13, lineHeight: 1.8, fontWeight: 700 }}>
            چون طراحی باید با واقعیت کلاس، سطح زبان، زمان جلسه، کتاب و عملکرد
            دانش‌آموزان هماهنگ باشد. انتخاب نهایی هنوز در فرم تولید درس کنترل می‌شود.
          </p>
        </div>
      </div>
    );
  }

  function GeneratedPlanPreview() {
    const activities = activeClassPlan?.currentSession.activities ?? [];

    return (
      <Card>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 16,
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 950 }}>طرح درس تولیدشده</div>
          <Chip tone="green">
            {toPersianDigits(activeClassPlan?.currentSession.sessionNumber ?? 1)} ·{" "}
            {activeClassPlan?.methodologyLabel ?? "Smart Hybrid"}
          </Chip>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {activities.slice(0, 6).map((activity, index) => {
            const dotColors = [
              colors.red,
              colors.green,
              colors.greenLight,
              colors.blue,
              colors.gold,
              colors.red,
            ];

            return (
              <div key={`${activity.name}-${index}`} style={{ display: "flex", gap: 14 }}>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    flex: "0 0 auto",
                  }}
                >
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: "50%",
                      background: dotColors[index % dotColors.length],
                      marginTop: 5,
                      border: "2px solid #FFFFFF",
                      boxShadow: `0 0 0 1.5px ${dotColors[index % dotColors.length]}`,
                    }}
                  />
                  <div
                    style={{
                      width: 2,
                      flex: 1,
                      minHeight: 14,
                      background: "#ECE6DA",
                      display: index === activities.length - 1 ? "none" : "block",
                    }}
                  />
                </div>
                <div style={{ flex: 1, paddingBottom: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                    <span style={{ fontSize: 14, fontWeight: 950 }}>{activity.name}</span>
                    <span style={{ color: colors.dormant, fontSize: 11, fontWeight: 800 }}>
                      {toPersianDigits(activity.timingMinutes)} دقیقه
                    </span>
                  </div>
                  <p
                    dir="ltr"
                    lang="en"
                    style={{
                      color: colors.dim,
                      margin: "4px 0 0",
                      fontSize: 12.5,
                      lineHeight: 1.65,
                      textAlign: "left",
                    }}
                  >
                    {activity.timelineSummary || activity.studentTasks}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    );
  }

  function renderAssignments() {
    if (!selectedClass) {
      return (
        <EmptyState
          title="اول کلاس را بسازید"
          description="ارزیابی و تمرین‌ها بعد از ساخت کلاس و طراحی جلسه فعال می‌شوند."
          action={
            <button type="button" onClick={() => setView("create")} style={primaryButtonStyle}>
              ساخت کلاس
            </button>
          }
        />
      );
    }

    return (
      <div>
        <button
          type="button"
          onClick={() => setView("overview")}
          style={{
            border: "none",
            background: "transparent",
            color: colors.muted,
            padding: 0,
            marginBottom: 10,
            fontSize: 13,
            fontWeight: 800,
          }}
        >
          ← بازگشت به مرور کلی
        </button>
        <h1 style={{ fontSize: 30, fontWeight: 950, margin: "8px 0 0" }}>
          ارزیابی و بازخورد
        </h1>
        <p style={{ color: colors.dim, margin: "7px 0 18px", fontWeight: 700 }}>
          آزمون‌های منتشرشده و تمرین‌های کلاس {selectedClass.className}.
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(280px, .6fr)", gap: 16 }}>
          <Card>
            <h2 style={{ margin: "0 0 14px", fontSize: 19, fontWeight: 950 }}>
              تمرین‌ها و آزمون‌های منتشرشده
            </h2>
            {visibleAssignments.length === 0 ? (
              <p style={{ color: colors.dim, fontWeight: 700 }}>
                هنوز ارزیابی منتشر نشده است. از فضای طراحی درس، Quiz Assembler یا
                Summative Builder را اجرا و سپس منتشر کنید.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {visibleAssignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    style={{
                      border: "1px solid #F1ECE2",
                      borderRadius: 13,
                      padding: 14,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div>
                      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 950 }}>
                        {assignment.title}
                      </h3>
                      <p style={{ margin: "5px 0 0", color: colors.muted, fontSize: 12 }}>
                        {toPersianDigits(assignment.targetStudentIds.length)} دانش‌آموز ·{" "}
                        {readAssignmentDeliveryMode(assignment) === "HOMEWORK"
                          ? "تکلیف خانه"
                          : "کلاس زنده"}
                      </p>
                    </div>
                    <Chip tone={assignment.status === "PUBLISHED" ? "green" : "gold"}>
                      {assignment.status}
                    </Chip>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <div
            style={{
              background: colors.black,
              borderRadius: 16,
              padding: "20px 22px",
              color: "#F4F1EC",
              alignSelf: "start",
            }}
          >
            <div style={{ color: colors.greenLight, fontSize: 12, fontWeight: 900 }}>
              دستیار ارزیابی
            </div>
            <p style={{ margin: "8px 0 16px", color: "#C9C4D6", lineHeight: 1.8 }}>
              برای ساخت کوییز جلسه‌ای، وارد طراحی درس شوید و از بخش آزمون جلسه‌ای با
              هوش مصنوعی استفاده کنید.
            </p>
            <button type="button" onClick={() => goToView("workspace")} style={primaryButtonStyle}>
              ساخت آزمون جلسه‌ای
            </button>
          </div>
        </div>
      </div>
    );
  }

  function renderStudents() {
    if (!selectedClass) {
      return (
        <EmptyState
          title="کلاسی برای فهرست دانش‌آموزان نیست"
          description="بعد از ساخت کلاس، دانش‌آموزان با کد ورود خودشان ثبت‌نام می‌کنند و اینجا دیده می‌شوند."
          action={
            <button type="button" onClick={() => setView("create")} style={primaryButtonStyle}>
              ساخت کلاس
            </button>
          }
        />
      );
    }

    return (
      <div>
        <h1 style={{ fontSize: 31, fontWeight: 950, margin: "8px 0 0" }}>
          دانش‌آموزان
        </h1>
        <p style={{ color: colors.dim, margin: "7px 0 20px", fontWeight: 700 }}>
          {toPersianDigits(visibleStudents.length)} نفر · برای دیدن جزئیات هر
          دانش‌آموز رویش بزن.
        </p>
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1.4fr 1fr 1.2fr",
              gap: 12,
              padding: "14px 20px",
              borderBottom: "1.5px solid #EDE8DD",
              color: colors.dormant,
              fontSize: 12,
              fontWeight: 900,
            }}
          >
            <span>نام</span>
            <span>مبحث کنونی</span>
            <span>تسلط</span>
            <span>وضعیت</span>
          </div>
          {visibleStudents.length === 0 ? (
            <div style={{ padding: 26, color: colors.dim, fontWeight: 800 }}>
              هنوز دانش‌آموزی وارد این کلاس نشده است. کد{" "}
              <code dir="ltr" style={{ color: colors.red, fontWeight: 950 }}>
                {selectedClass.classJoinCode}
              </code>{" "}
              را به دانش‌آموزان بدهید.
            </div>
          ) : (
            visibleStudents.map((student, index) => {
              const score = clampPercent(student.learningProfile.averageScore);
              const status =
                student.status === "ARCHIVED"
                  ? { label: "بایگانی", tone: "neutral" as const }
                  : score >= 80
                    ? { label: "در مسیر", tone: "green" as const }
                    : score >= 55
                      ? { label: "آماده پیشرفت", tone: "blue" as const }
                      : { label: "نیازمند توجه", tone: "red" as const };
              const currentConcept =
                student.learningProfile.weakObjectives[0] ??
                selectedClass.currentTopic ??
                "جلسه جاری";

              return (
                <div
                  key={student.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "2fr 1.4fr 1fr 1.2fr",
                    gap: 12,
                    alignItems: "center",
                    padding: "13px 20px",
                    borderBottom: "1px solid #F4F0E8",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 11 }}>
                    <span style={avatarStyle(index)}>{getInitial(student.displayName)}</span>
                    <span style={{ fontSize: 14.5, fontWeight: 950 }}>
                      {student.displayName}
                    </span>
                  </span>
                  <span style={{ color: colors.dim, fontSize: 13, fontWeight: 800 }}>
                    {currentConcept}
                  </span>
                  <span
                    style={{
                      color: score < 55 ? colors.red : score < 80 ? colors.gold : colors.green,
                      fontSize: 13,
                      fontWeight: 950,
                    }}
                  >
                    {formatPercent(score)}
                  </span>
                  <Chip tone={status.tone}>{status.label}</Chip>
                </div>
              );
            })
          )}
        </Card>
      </div>
    );
  }

  function renderReports() {
    const completedAttempts = visiblePerformance?.completedAttempts ?? visibleAttempts.length;
    const pendingReviews = visiblePerformance?.pendingTeacherReviews ?? 0;
    const neuralConnections =
      visiblePerformance?.neuralConnectionsStrengthened ??
      visibleStudents.reduce(
        (total, student) => total + student.learningProfile.neuralConnectionsStrengthened,
        0,
      );

    return (
      <div>
        <h1 style={{ fontSize: 31, fontWeight: 950, margin: "8px 0 0" }}>
          گزارش‌های کلاس
        </h1>
        <p style={{ color: colors.dim, margin: "7px 0 20px", fontWeight: 700 }}>
          خلاصه عملکرد کلاس برای تصمیم بعدی معلم.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 14,
          }}
        >
          <Card>
            <MetricMini label="میانگین تسلط" value={averageMastery} textValue={formatPercent(averageMastery)} tone={colors.green} />
          </Card>
          <Card>
            <MetricMini label="تلاش ثبت‌شده" value={completedAttempts} tone={colors.ink} />
          </Card>
          <Card>
            <MetricMini label="نیازمند بررسی معلم" value={pendingReviews} tone={colors.red} />
          </Card>
          <Card>
            <MetricMini label="اتصال تقویت‌شده" value={neuralConnections} tone={colors.green} />
          </Card>
        </div>
        <div style={{ marginTop: 16 }}>
          <MasteryPanel />
        </div>
      </div>
    );
  }
}
