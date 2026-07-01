import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";

import {
  DEFAULT_ASSESSMENT_PREFERENCES,
} from "@/lib/teacher/assessment";
import {
  buildClassPerformanceSummary,
  createClassJoinCode,
  createClassStorageId,
  findClassByJoinCode,
  normalizeClassJoinCode,
  readAllClassCurriculums,
  writeClassCurriculum,
  type StoredCurriculumClass,
} from "@/lib/teacher/curriculum-store";
import { toTeacherClassSummary } from "@/lib/teacher/class-plan-presenter";
import {
  ACTIVE_TEACHER_SUBJECT,
  DEFAULT_TEACHER_METHODOLOGY_ID,
  SUBJECT_COMING_SOON_MESSAGE,
  isTeacherSubject,
} from "@/lib/teacher/pedagogy";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function formatJoinCode(value: string) {
  const normalized = normalizeClassJoinCode(value);
  const body = normalized.startsWith("HB")
    ? normalized.slice(2)
    : normalized;
  const padded = body.slice(0, 8).padEnd(8, "0");

  return `HB-${padded.slice(0, 4)}-${padded.slice(4, 8)}`;
}

async function createAvailableJoinCode(seed: string) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = createClassJoinCode(`${seed}-${attempt}-${randomUUID()}`);
    const existing = await findClassByJoinCode(code);

    if (!existing) {
      return code;
    }
  }

  throw new Error("Could not create a unique class code.");
}

export async function GET(request: NextRequest) {
  try {
    const teacherSessionId =
      request.nextUrl.searchParams.get("teacherSessionId")?.trim() ?? "";
    const records = await readAllClassCurriculums();
    const teacherRecords = teacherSessionId
      ? records.filter((record) => record.teacherSessionId === teacherSessionId)
      : records;

    return NextResponse.json({
      success: true,
      classes: teacherRecords
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map(toTeacherClassSummary),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = readObject(await request.json());
    const teacherSessionId = readString(payload.teacherSessionId);
    const teacherDisplayName = readString(payload.teacherDisplayName);
    const teacherAffiliation = readString(payload.teacherAffiliation);
    const teacherOrganizationName = readString(payload.teacherOrganizationName);
    const subject = readString(payload.subject);
    const className = readString(payload.className);
    const requestedJoinCode = readString(payload.classJoinCode);

    if (!teacherSessionId || !teacherDisplayName || !className) {
      return NextResponse.json(
        {
          success: false,
          message: "Teacher name, teacher session, and class name are required.",
        },
        { status: 400 },
      );
    }

    if (teacherAffiliation === "Institute/School" && !teacherOrganizationName) {
      return NextResponse.json(
        {
          success: false,
          message: "School or institute name is required.",
        },
        { status: 400 },
      );
    }

    if (!isTeacherSubject(subject)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid class subject.",
        },
        { status: 400 },
      );
    }

    if (subject !== ACTIVE_TEACHER_SUBJECT) {
      return NextResponse.json(
        {
          success: false,
          message: SUBJECT_COMING_SOON_MESSAGE,
        },
        { status: 400 },
      );
    }

    const classJoinCode = requestedJoinCode
      ? formatJoinCode(requestedJoinCode)
      : await createAvailableJoinCode(`${teacherSessionId}-${className}`);
    const existingClass = await findClassByJoinCode(classJoinCode);

    if (existingClass) {
      return NextResponse.json(
        {
          success: false,
          message: "This class code already exists. Choose another code.",
        },
        { status: 409 },
      );
    }

    const now = new Date().toISOString();
    const record: StoredCurriculumClass = {
      id: createClassStorageId(className),
      createdAt: now,
      className,
      classJoinCode,
      teacherDisplayName,
      teacherAffiliation,
      teacherOrganizationName,
      teacherSessionId,
      classPublicName: className,
      subject,
      methodologyId: DEFAULT_TEACHER_METHODOLOGY_ID,
      students: 0,
      proficiencyLevel: "",
      sessionLengthMinutes: 45,
      totalSessions: 0,
      chapterTimeline: "",
      curriculumPosition: {
        unit: "",
        chapter: "",
        topic: "",
      },
      uploadedPdfs: [],
      curriculumInformation: {
        units: [],
        chapters: [],
        learningObjectives: [],
      },
      assessmentPreferences: DEFAULT_ASSESSMENT_PREFERENCES,
      assessmentHistory: [],
      progress: {
        currentUnit: "",
        currentChapter: "",
        currentTopic: "",
        activeSessionNumber: 1,
        activeSessionStatus: "NOT_STARTED",
        sessionsCompleted: 0,
        sessionsRemaining: 0,
        curriculumCompletionPercent: 0,
        learningObjectivesCompleted: [],
        updatedAt: now,
      },
      roadmapSessions: [],
      generatedLessonPlans: [],
      latestAdaptivePlan: null,
      sessionHistory: [],
      teacherFeedbackHistory: [],
      regenerationHistory: [],
      studentProfiles: [],
      publishedAssignments: [],
      studentAttempts: [],
      classPerformanceSummary: buildClassPerformanceSummary({
        studentProfiles: [],
        studentAttempts: [],
      }),
    };

    await writeClassCurriculum(record);
    await logActivityEventSafe({
      actorRole: "Teacher",
      actorId: teacherSessionId,
      actorDisplayName: teacherDisplayName,
      teacherSessionId,
      classId: record.id,
      className: record.className,
      eventType: "CLASS_CREATED",
      eventLabel: "Class identity created",
      summary: `Teacher created class ${record.className}.`,
      metadata: {
        subject,
        teacherAffiliation,
        hasOrganizationName: Boolean(teacherOrganizationName),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Class identity created.",
      classSummary: toTeacherClassSummary(record),
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: getErrorMessage(error),
      },
      { status: 500 },
    );
  }
}
