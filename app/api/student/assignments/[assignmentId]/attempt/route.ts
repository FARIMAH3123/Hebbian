import { NextResponse, type NextRequest } from "next/server";

import {
  buildClassPerformanceSummary,
  createReviewId,
  hashStudentSessionToken,
  readAllClassCurriculums,
  sanitizeStudentProfile,
  updateStudentLearningProfile,
  writeClassCurriculum,
  type StoredStudentAttempt,
  type StoredStudentAttemptAnswer,
} from "@/lib/teacher/curriculum-store";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

type RouteContext = {
  params: Promise<{
    assignmentId: string;
  }>;
};

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown error";
}

function readBearerToken(request: NextRequest) {
  const authorization = request.headers.get("authorization") ?? "";

  if (authorization.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }

  return "";
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeAnswer(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function buildAttemptFeedback(scorePercent: number, pendingReviews: number) {
  if (pendingReviews > 0) {
    return "پاسخ‌های شما ثبت شد. بخشی از پاسخ‌ها نیاز به بررسی معلم دارد؛ تا آن زمان مسیر مرور شما ذخیره شد.";
  }

  if (scorePercent >= 80) {
    return "عالی بود. چند اتصال یادگیری قوی‌تر شد و مسیر مرور بعدی کوتاه‌تر می‌شود.";
  }

  if (scorePercent >= 50) {
    return "پیشرفت خوبی ثبت شد. چند نقطه هنوز نیاز به مرور فاصله‌دار دارد.";
  }

  return "این تلاش ذخیره شد. هبیان چند مرور سبک پیشنهاد می‌دهد تا اتصال‌های ضعیف‌تر تقویت شوند.";
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const token = readBearerToken(request);

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Student session token is required." },
        { status: 401 },
      );
    }

    const { assignmentId } = await context.params;
    const payload = readObject(await request.json());
    const submittedAnswers = readObject(payload.answers);
    const tokenHash = hashStudentSessionToken(token);
    const records = await readAllClassCurriculums();

    for (const record of records) {
      const student = record.studentProfiles.find(
        (profile) =>
          profile.sessionTokenHash === tokenHash && profile.status === "ACTIVE",
      );

      if (!student) {
        continue;
      }

      const assignment = record.publishedAssignments.find(
        (item) => item.id === assignmentId,
      );

      if (
        !assignment ||
        assignment.status !== "PUBLISHED" ||
        !assignment.targetStudentIds.includes(student.id)
      ) {
        return NextResponse.json(
          { success: false, message: "Assignment was not found for this student." },
          { status: 404 },
        );
      }

      const existingAttempt = record.studentAttempts.find(
        (attempt) =>
          attempt.assignmentId === assignment.id && attempt.studentId === student.id,
      );

      if (existingAttempt) {
        return NextResponse.json(
          { success: false, message: "This assignment was already submitted." },
          { status: 409 },
        );
      }

      const assessment = record.assessmentHistory.find(
        (item) => item.id === assignment.sourceAssessmentId,
      );

      if (!assessment) {
        return NextResponse.json(
          { success: false, message: "Assessment source was not found." },
          { status: 404 },
        );
      }

      const answerKey = new Map(
        assessment.answerKey.map((answer) => [answer.questionId, answer.answer]),
      );
      const scoredAnswers: StoredStudentAttemptAnswer[] = [];

      for (const section of assessment.sections) {
        for (const question of section.questions) {
          const response = readString(submittedAnswers[question.id]);
          const objectiveId =
            assignment.questionObjectiveMap[question.id] ??
            assignment.objectives[0] ??
            "General objective";
          const isAutoScorable =
            section.questionType === "MULTIPLE_CHOICE" ||
            section.questionType === "FILL_BLANK";
          const expectedAnswer = readString(answerKey.get(question.id));
          const isCorrect =
            isAutoScorable &&
            expectedAnswer.length > 0 &&
            normalizeAnswer(response) === normalizeAnswer(expectedAnswer);

          scoredAnswers.push({
            questionId: question.id,
            response,
            awardedPoints: isCorrect ? question.points : 0,
            maxPoints: question.points,
            objectiveId,
            needsTeacherReview: !isAutoScorable,
          });
        }
      }

      const totalScore = scoredAnswers.reduce(
        (sum, answer) => sum + answer.awardedPoints,
        0,
      );
      const maxScore = scoredAnswers.reduce(
        (sum, answer) => sum + answer.maxPoints,
        0,
      );
      const objectiveScores = new Map<
        string,
        { earned: number; possible: number }
      >();

      for (const answer of scoredAnswers) {
        if (answer.needsTeacherReview) {
          continue;
        }

        const current = objectiveScores.get(answer.objectiveId) ?? {
          earned: 0,
          possible: 0,
        };
        current.earned += answer.awardedPoints;
        current.possible += answer.maxPoints;
        objectiveScores.set(answer.objectiveId, current);
      }

      const objectivePerformance = Object.fromEntries(
        Array.from(objectiveScores.entries()).map(([objective, value]) => [
          objective,
          value.possible > 0 ? Math.round((value.earned / value.possible) * 100) : 0,
        ]),
      );
      const pendingReviews = scoredAnswers.filter(
        (answer) => answer.needsTeacherReview,
      ).length;
      const scorePercent =
        maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;
      const attempt: StoredStudentAttempt = {
        id: createReviewId(),
        assignmentId: assignment.id,
        classId: record.id,
        studentId: student.id,
        answers: scoredAnswers,
        totalScore,
        maxScore,
        objectivePerformance,
        submittedAt: new Date().toISOString(),
        aiFeedback: buildAttemptFeedback(scorePercent, pendingReviews),
      };

      record.studentAttempts = [...record.studentAttempts, attempt];
      record.studentProfiles = record.studentProfiles.map((profile) =>
        profile.id === student.id
          ? {
              ...profile,
              learningProfile: updateStudentLearningProfile(profile, attempt),
            }
          : profile,
      );
      record.classPerformanceSummary = buildClassPerformanceSummary(record);
      await writeClassCurriculum(record);
      await logActivityEventSafe({
        actorRole: "Student",
        actorId: student.id,
        actorDisplayName: student.displayName,
        teacherSessionId: record.teacherSessionId,
        classId: record.id,
        className: record.className,
        eventType: "ASSESSMENT_ATTEMPT_SUBMITTED",
        eventLabel: "Assessment attempt submitted",
        summary: `${student.displayName} submitted ${assignment.title} with ${scorePercent}%.`,
        metadata: {
          assignmentId: assignment.id,
          assessmentId: assessment.id,
          pendingTeacherReviews: pendingReviews,
          objectiveCount: Object.keys(objectivePerformance).length,
        },
        performance: {
          scorePercent,
          totalScore,
          maxScore,
          objectivePerformance,
          weakObjectives:
            record.studentProfiles.find((profile) => profile.id === student.id)
              ?.learningProfile.weakObjectives ?? [],
        },
      });

      return NextResponse.json({
        success: true,
        message: "Attempt submitted.",
        attempt,
        student: record.studentProfiles
          .filter((profile) => profile.id === student.id)
          .map(sanitizeStudentProfile)[0],
        classPerformanceSummary: record.classPerformanceSummary,
      });
    }

    return NextResponse.json(
      { success: false, message: "Student session was not found." },
      { status: 401 },
    );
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
