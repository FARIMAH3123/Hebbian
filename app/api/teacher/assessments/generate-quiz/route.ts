import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";

import {
  EXAM_QUESTION_TYPES,
  buildAssessmentCoachState,
  isAssessmentDeliveryMode,
  isAssessmentDuration,
  isExamDifficulty,
  isExamQuestionType,
  isExamSkill,
  type ExamQuestionCounts,
  type GeneratedAnswer,
  type GeneratedExamQuestion,
  type GeneratedExamSection,
  type GeneratedRubricItem,
  type SessionQuizBlueprint,
  type StoredGeneratedAssessment,
} from "@/lib/teacher/assessment";
import {
  createReviewId,
  readClassCurriculum,
  writeClassCurriculum,
} from "@/lib/teacher/curriculum-store";
import { buildSessionAssessmentContext } from "@/lib/teacher/session-assessment-context";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
const fallbackModels = ["gemini-2.5-flash", "gemini-flash-latest"];
const modelCandidates = Array.from(new Set([primaryModel, ...fallbackModels]));
const maxRepairInputCharacters = 60000;

const stringListSchema: Schema = {
  type: Type.ARRAY,
  minItems: "1",
  items: { type: Type.STRING },
};

const generatedQuizSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "title",
    "coveredUnits",
    "durationMinutes",
    "totalPoints",
    "studentInstructions",
    "sections",
    "answerKey",
    "rubric",
    "teacherGuidance",
  ],
  properties: {
    title: { type: Type.STRING },
    coveredUnits: stringListSchema,
    durationMinutes: { type: Type.INTEGER },
    totalPoints: { type: Type.INTEGER },
    studentInstructions: stringListSchema,
    sections: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        required: [
          "title",
          "questionType",
          "skill",
          "instructions",
          "questions",
        ],
        properties: {
          title: { type: Type.STRING },
          questionType: {
            type: Type.STRING,
            enum: [...EXAM_QUESTION_TYPES],
          },
          skill: {
            type: Type.STRING,
            enum: ["READING", "WRITING", "GRAMMAR", "VOCABULARY", "SPEAKING"],
          },
          instructions: { type: Type.STRING },
          questions: {
            type: Type.ARRAY,
            minItems: "1",
            items: {
              type: Type.OBJECT,
              required: ["id", "prompt", "points"],
              properties: {
                id: { type: Type.STRING },
                prompt: { type: Type.STRING },
                points: { type: Type.INTEGER },
              },
            },
          },
        },
      },
    },
    answerKey: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        required: ["questionId", "answer", "scoringGuidance"],
        properties: {
          questionId: { type: Type.STRING },
          answer: { type: Type.STRING },
          scoringGuidance: { type: Type.STRING },
        },
      },
    },
    rubric: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        required: ["criterion", "points", "description"],
        properties: {
          criterion: { type: Type.STRING },
          points: { type: Type.INTEGER },
          description: { type: Type.STRING },
        },
      },
    },
    teacherGuidance: stringListSchema,
  },
};

class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function readObject(value: unknown) {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function readStringArray(value: unknown) {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean)
    : [];
}

function readPositiveInteger(value: unknown) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseQuestionCounts(value: unknown): ExamQuestionCounts {
  const counts = readObject(value);
  const parsed = Object.fromEntries(
    EXAM_QUESTION_TYPES.map((type) => {
      const count = Number(counts[type]);
      return [type, Number.isInteger(count) && count >= 0 ? count : -1];
    }),
  ) as ExamQuestionCounts;

  if (Object.values(parsed).some((count) => count < 0 || count > 50)) {
    throw new HttpError("Question counts must be integers between 0 and 50.", 400);
  }

  if (Object.values(parsed).reduce((sum, count) => sum + count, 0) < 1) {
    throw new HttpError("At least one quiz question is required.", 400);
  }

  return parsed;
}

function parseBlueprint(value: unknown): SessionQuizBlueprint {
  const payload = readObject(value);
  const classId = readString(payload.classId);
  const duration = Number(payload.durationMinutes);
  const totalPoints = readPositiveInteger(payload.totalPoints);
  const skills = Array.from(new Set(readStringArray(payload.skills))).filter(
    isExamSkill,
  );
  const questionCounts = parseQuestionCounts(payload.questionCounts);
  const sessionNumber = Number(payload.sessionNumber);
  const topicFocus = Array.from(new Set(readStringArray(payload.topicFocus)));
  const deliveryMode = readString(payload.deliveryMode);

  if (!classId) {
    throw new HttpError("Class id is required.", 400);
  }
  if (topicFocus.length === 0) {
    throw new HttpError("Select or write at least one assessment topic.", 400);
  }
  if (!isAssessmentDuration(duration)) {
    throw new HttpError("Assessment duration must be 10, 15, 30, or 60 minutes.", 400);
  }
  if (!totalPoints || totalPoints > 500) {
    throw new HttpError("Total points must be between 1 and 500.", 400);
  }
  if (skills.length === 0) {
    throw new HttpError("Select at least one English skill.", 400);
  }
  if (!isExamDifficulty(payload.difficulty)) {
    throw new HttpError("Quiz difficulty is invalid.", 400);
  }
  if (!isAssessmentDeliveryMode(deliveryMode)) {
    throw new HttpError("Quiz delivery mode is invalid.", 400);
  }

  const totalQuestions = Object.values(questionCounts).reduce(
    (sum, count) => sum + count,
    0,
  );
  if (totalPoints < totalQuestions) {
    throw new HttpError("Total points cannot be lower than the question count.", 400);
  }

  return {
    classId,
    sessionNumber: Number.isInteger(sessionNumber) ? sessionNumber : undefined,
    topicFocus: topicFocus.slice(0, 12),
    durationMinutes: duration,
    totalPoints,
    skills,
    difficulty: payload.difficulty,
    questionCounts,
    deliveryMode,
    teacherStrategy: readString(payload.teacherStrategy).slice(0, 2000),
    questionStyleNotes: readString(payload.questionStyleNotes).slice(0, 2000),
  };
}

function parseQuestions(value: unknown): GeneratedExamQuestion[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    const question = readObject(item);
    return {
      id: readString(question.id),
      prompt: readString(question.prompt),
      points: readPositiveInteger(question.points) ?? 0,
    };
  });
}

function parseSections(value: unknown): GeneratedExamSection[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    const section = readObject(item);
    const questionType = isExamQuestionType(section.questionType)
      ? section.questionType
      : "SHORT_ANSWER";
    const skill = isExamSkill(section.skill) ? section.skill : "READING";

    return {
      title: readString(section.title, "Quiz section"),
      questionType,
      skill,
      instructions: readString(section.instructions),
      questions: parseQuestions(section.questions),
    };
  });
}

function parseAnswerKey(value: unknown): GeneratedAnswer[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    const answer = readObject(item);
    return {
      questionId: readString(answer.questionId),
      answer: readString(answer.answer),
      scoringGuidance: readString(answer.scoringGuidance),
    };
  });
}

function parseRubric(value: unknown): GeneratedRubricItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => {
    const rubric = readObject(item);
    return {
      criterion: readString(rubric.criterion),
      points: readPositiveInteger(rubric.points) ?? 0,
      description: readString(rubric.description),
    };
  });
}

function validateGeneratedQuiz(
  value: unknown,
  blueprint: SessionQuizBlueprint,
  className: string,
  expectedCoveredUnit: string,
) {
  const root = readObject(value);
  const coveredUnits = readStringArray(root.coveredUnits);
  const sections = parseSections(root.sections);
  const answerKey = parseAnswerKey(root.answerKey);
  const rubric = parseRubric(root.rubric);
  const questions = sections.flatMap((section) =>
    section.questions.map((question) => ({
      ...question,
      questionType: section.questionType,
    })),
  );
  const questionIds = questions.map((question) => question.id);

  if (
    Number(root.durationMinutes) !== blueprint.durationMinutes ||
    Number(root.totalPoints) !== blueprint.totalPoints
  ) {
    throw new Error("Generated duration or total points changed from the teacher blueprint.");
  }
  if (!coveredUnits.includes(expectedCoveredUnit)) {
    throw new Error("Generated quiz changed the source unit.");
  }
  if (questionIds.some((id) => !id) || new Set(questionIds).size !== questionIds.length) {
    throw new Error("Question ids must be non-empty and unique.");
  }
  if (sections.some((section) => !blueprint.skills.includes(section.skill))) {
    throw new Error("Generated sections must use only the teacher-selected skills.");
  }

  for (const type of EXAM_QUESTION_TYPES) {
    const actualCount = questions.filter(
      (question) => question.questionType === type,
    ).length;
    if (actualCount !== blueprint.questionCounts[type]) {
      throw new Error(
        `${type} requires ${blueprint.questionCounts[type]} questions, received ${actualCount}.`,
      );
    }
  }

  const allocatedPoints = questions.reduce((sum, question) => sum + question.points, 0);
  if (allocatedPoints !== blueprint.totalPoints) {
    throw new Error(
      `Question points total ${allocatedPoints}; exactly ${blueprint.totalPoints} are required.`,
    );
  }

  const answerIds = answerKey.map((answer) => answer.questionId);
  if (
    answerIds.length !== questionIds.length ||
    questionIds.some((id) => !answerIds.includes(id))
  ) {
    throw new Error("The answer key must contain exactly one answer per question.");
  }

  const rubricPoints = rubric.reduce((sum, item) => sum + item.points, 0);
  if (rubricPoints !== blueprint.totalPoints) {
    throw new Error(
      `Rubric points total ${rubricPoints}; exactly ${blueprint.totalPoints} are required.`,
    );
  }

  return {
    title: readString(root.title, `${className} Session Quiz`),
    coveredUnits: [expectedCoveredUnit],
    durationMinutes: blueprint.durationMinutes,
    totalPoints: blueprint.totalPoints,
    studentInstructions: readStringArray(root.studentInstructions),
    sections,
    answerKey,
    rubric,
    teacherGuidance: readStringArray(root.teacherGuidance),
  };
}

function createPrompt(
  blueprint: SessionQuizBlueprint,
  context: ReturnType<typeof buildSessionAssessmentContext>,
) {
  return `
You are a senior English quiz assessment designer.
Generate a session-based quiz in English for an Iranian English class.

Teacher quiz blueprint:
${JSON.stringify(blueprint, null, 2)}

Hard rules:
- Generate all quiz content, student instructions, questions, answer key, rubric, and teacher guidance in English.
- Use only the implemented/current session evidence below.
- Do not assess locked future sessions or untouched textbook content.
- Do not include individual student names.
- Preserve exactly ${blueprint.durationMinutes} minutes and ${blueprint.totalPoints} total points.
- Preserve the exact question counts for every type.
- Cover these teacher-selected topic focuses: ${blueprint.topicFocus.join(", ")}.
- Fit delivery mode ${blueprint.deliveryMode}; LIVE_CLASS should be usable during class, HOMEWORK should be usable after class.
- Align every question to selected skills and ${blueprint.difficulty} difficulty.
- Multiple-choice and fill-blank questions need objective answer-key entries for auto-scoring.
- Short-answer and writing questions need clear scoring guidance for teacher review.
- Question points and rubric points must each sum independently to ${blueprint.totalPoints}.
- Return only valid JSON matching the response schema.

Session and class evidence:
${JSON.stringify(context, null, 2)}
`;
}

async function requestQuiz(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
) {
  return ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: generatedQuizSchema,
      temperature: 0.18,
      maxOutputTokens: 24000,
    },
  });
}

async function repairQuiz(
  ai: GoogleGenAI,
  model: string,
  malformedText: string,
  errorMessage: string,
  blueprint: SessionQuizBlueprint,
) {
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Repair this quiz JSON. Return only one valid JSON object matching the schema. Preserve this exact blueprint: ${JSON.stringify(blueprint)}. Validation error: ${errorMessage}\n\n${malformedText.slice(0, maxRepairInputCharacters)}`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: generatedQuizSchema,
      temperature: 0,
      maxOutputTokens: 24000,
    },
  });

  if (!response.text) {
    throw new Error("Gemini returned an empty quiz repair response.");
  }

  return response.text;
}

function parseJson(text: string) {
  return JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""),
  ) as unknown;
}

export async function POST(request: NextRequest) {
  try {
    const blueprint = parseBlueprint(await request.json());
    const record = await readClassCurriculum(blueprint.classId);
    let context: ReturnType<typeof buildSessionAssessmentContext>;

    try {
      context = buildSessionAssessmentContext(
        record,
        blueprint.sessionNumber,
      );
    } catch (error) {
      throw new HttpError(
        error instanceof Error ? error.message : "Session context is invalid.",
        400,
      );
    }
    const expectedCoveredUnit = context.session.unit || context.session.topic;
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = createPrompt(blueprint, context);
    const errors: string[] = [];

    for (const model of modelCandidates) {
      try {
        const response = await requestQuiz(ai, model, prompt);
        if (!response.text) {
          throw new Error("Gemini returned an empty quiz response.");
        }

        let parsed: ReturnType<typeof validateGeneratedQuiz>;
        try {
          parsed = validateGeneratedQuiz(
            parseJson(response.text),
            blueprint,
            record.className,
            expectedCoveredUnit,
          );
        } catch (error) {
          const repaired = await repairQuiz(
            ai,
            model,
            response.text,
            error instanceof Error ? error.message : "Invalid quiz JSON",
            blueprint,
          );
          parsed = validateGeneratedQuiz(
            parseJson(repaired),
            blueprint,
            record.className,
            expectedCoveredUnit,
          );
        }

        const assessment: StoredGeneratedAssessment = {
          id: createReviewId(),
          classId: record.id,
          createdAt: new Date().toISOString(),
          status: "SCHEDULED",
          model,
          assessmentKind: "SESSION_QUIZ",
          ...parsed,
          coveredSessionNumbers: [context.session.sessionNumber],
          sourceSessionNumbers: [context.session.sessionNumber],
          skills: blueprint.skills,
          difficulty: blueprint.difficulty,
          questionCounts: blueprint.questionCounts,
          teacherStrategy: blueprint.teacherStrategy,
          topicFocus: blueprint.topicFocus,
          deliveryMode: blueprint.deliveryMode,
          questionStyleNotes: blueprint.questionStyleNotes,
        };

        record.assessmentHistory = [...record.assessmentHistory, assessment];
        await writeClassCurriculum(record);
        await logActivityEventSafe({
          actorRole: "Teacher",
          actorId: record.teacherSessionId,
          actorDisplayName: record.teacherDisplayName,
          teacherSessionId: record.teacherSessionId,
          classId: record.id,
          className: record.className,
          eventType: "SESSION_QUIZ_GENERATED",
          eventLabel: "Session quiz generated",
          summary: `Generated ${assessment.title} for session ${context.session.sessionNumber}.`,
          metadata: {
            model,
            sessionNumber: context.session.sessionNumber,
            topicFocus: assessment.topicFocus,
            deliveryMode: assessment.deliveryMode,
            skills: assessment.skills,
            difficulty: assessment.difficulty,
            questionCounts: assessment.questionCounts,
          },
          performance: {
            durationMinutes: assessment.durationMinutes,
            totalPoints: assessment.totalPoints,
            questionCount: Object.values(assessment.questionCounts).reduce(
              (sum, count) => sum + count,
              0,
            ),
          },
        });

        return NextResponse.json({
          success: true,
          message: "Session quiz generated from the implemented lesson.",
          assessment,
          assessmentCoach: buildAssessmentCoachState(
            record.roadmapSessions,
            record.assessmentHistory,
          ),
        });
      } catch (error) {
        errors.push(
          `${model}: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    }

    throw new Error(`Could not generate a valid session quiz. ${errors.join(" | ")}`);
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status },
    );
  }
}
