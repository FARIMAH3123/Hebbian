import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";

import {
  EXAM_QUESTION_TYPES,
  buildAssessmentCoachState,
  isAssessmentDuration,
  isExamDifficulty,
  isExamQuestionType,
  isExamSkill,
  type ExamBlueprint,
  type ExamQuestionCounts,
  type GeneratedAnswer,
  type GeneratedExamQuestion,
  type GeneratedExamSection,
  type GeneratedRubricItem,
  type StoredGeneratedAssessment,
} from "@/lib/teacher/assessment";
import {
  createReviewId,
  readClassCurriculum,
  writeClassCurriculum,
} from "@/lib/teacher/curriculum-store";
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

const generatedAssessmentSchema: Schema = {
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
  propertyOrdering: [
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
        propertyOrdering: [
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
              propertyOrdering: ["id", "prompt", "points"],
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
        propertyOrdering: ["questionId", "answer", "scoringGuidance"],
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
        propertyOrdering: ["criterion", "points", "description"],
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
    ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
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
    throw new HttpError("At least one exam question is required.", 400);
  }

  return parsed;
}

function parseBlueprint(value: unknown): ExamBlueprint {
  const payload = readObject(value);
  const classId = readString(payload.classId);
  const coveredUnits = Array.from(new Set(readStringArray(payload.coveredUnits)));
  const duration = Number(payload.durationMinutes);
  const totalPoints = readPositiveInteger(payload.totalPoints);
  const skills = Array.from(new Set(readStringArray(payload.skills))).filter(isExamSkill);
  const questionCounts = parseQuestionCounts(payload.questionCounts);

  if (!classId) {
    throw new HttpError("Class id is required.", 400);
  }
  if (coveredUnits.length === 0) {
    throw new HttpError("Select at least one completed unit.", 400);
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
    throw new HttpError("Exam difficulty is invalid.", 400);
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
    coveredUnits,
    durationMinutes: duration,
    totalPoints,
    skills,
    difficulty: payload.difficulty,
    questionCounts,
    additionalInstructions: readString(payload.additionalInstructions).slice(0, 2000),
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
      title: readString(section.title, "Assessment section"),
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

function validateGeneratedAssessment(
  value: unknown,
  blueprint: ExamBlueprint,
  className: string,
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
  if (
    coveredUnits.length !== blueprint.coveredUnits.length ||
    blueprint.coveredUnits.some((unit) => !coveredUnits.includes(unit))
  ) {
    throw new Error("Generated assessment changed the selected units.");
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
    title: readString(root.title, `${className} Summative Assessment`),
    coveredUnits,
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
  blueprint: ExamBlueprint,
  className: string,
  lessonSources: unknown[],
) {
  return `
You are a senior English assessment designer. Generate a complete summative exam in English.

Teacher blueprint:
${JSON.stringify(blueprint, null, 2)}

Hard rules:
- Use only the implemented lesson-plan evidence below. Do not assess textbook content that was not taught in those plans.
- Preserve exactly ${blueprint.durationMinutes} minutes and ${blueprint.totalPoints} total points.
- Preserve the exact question counts for every type.
- Cover only these teacher-selected completed units: ${blueprint.coveredUnits.join(", ")}.
- Align every question to the selected skills and ${blueprint.difficulty} difficulty.
- Assign unique question ids and include exactly one answer-key entry per question.
- Question points and rubric points must each sum independently to ${blueprint.totalPoints}.
- Make prompts age-appropriate, unambiguous, culturally neutral, and answerable from taught content.
- Return only valid JSON matching the response schema.

Class: ${className}

Implemented lesson plans and teacher outcomes:
${JSON.stringify(lessonSources, null, 2)}
`;
}

async function requestAssessment(
  ai: GoogleGenAI,
  model: string,
  prompt: string,
) {
  return ai.models.generateContent({
    model,
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
      responseSchema: generatedAssessmentSchema,
      temperature: 0.15,
      maxOutputTokens: 24000,
    },
  });
}

async function repairAssessment(
  ai: GoogleGenAI,
  model: string,
  malformedText: string,
  errorMessage: string,
  blueprint: ExamBlueprint,
) {
  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Repair this assessment JSON. Return only one valid JSON object matching the schema. Preserve this exact blueprint: ${JSON.stringify(blueprint)}. Validation error: ${errorMessage}\n\n${malformedText.slice(0, maxRepairInputCharacters)}`,
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: generatedAssessmentSchema,
      temperature: 0,
      maxOutputTokens: 24000,
    },
  });

  if (!response.text) {
    throw new Error("Gemini returned an empty assessment repair response.");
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
    const completedSessions = record.roadmapSessions.filter(
      (session) =>
        session.status === "COMPLETED" &&
        blueprint.coveredUnits.includes(session.unit),
    );
    const eligibleUnits = new Set(
      record.roadmapSessions
        .filter((session) => session.status === "COMPLETED")
        .map((session) => session.unit),
    );

    if (blueprint.coveredUnits.some((unit) => !eligibleUnits.has(unit))) {
      throw new HttpError(
        "Summative assessments can include only completed units.",
        400,
      );
    }

    const completedByNumber = new Map(
      completedSessions.map((session) => [session.sessionNumber, session]),
    );
    const lessonSources = record.generatedLessonPlans.flatMap((plan) => {
      const planObject = readObject(plan);
      const currentSession = readObject(planObject.currentSession);
      const sessionNumber = Number(currentSession.sessionNumber);
      const roadmapSession = completedByNumber.get(sessionNumber);

      if (!roadmapSession) {
        return [];
      }

      const matchingReview = record.sessionHistory.find(
        (review) => review.sessionNumber === sessionNumber && review.wasCompleted,
      );

      return [
        {
          unit: roadmapSession.unit,
          chapter: roadmapSession.chapter,
          topic: roadmapSession.topic,
          sessionNumber,
          lessonPlan: currentSession,
          teacherOutcome: matchingReview
            ? {
                coveredText: matchingReview.coveredText,
                notCompletedText: matchingReview.notCompletedText,
                struggledConcepts: matchingReview.struggledConcepts,
                teacherNotes: matchingReview.teacherNotes,
              }
            : null,
        },
      ];
    });

    if (lessonSources.length === 0) {
      throw new HttpError(
        "No implemented lesson plans were found for the selected completed units.",
        400,
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = createPrompt(blueprint, record.className, lessonSources);
    const errors: string[] = [];

    for (const model of modelCandidates) {
      try {
        const response = await requestAssessment(ai, model, prompt);
        if (!response.text) {
          throw new Error("Gemini returned an empty assessment response.");
        }

        let parsed: ReturnType<typeof validateGeneratedAssessment>;
        try {
          parsed = validateGeneratedAssessment(
            parseJson(response.text),
            blueprint,
            record.className,
          );
        } catch (error) {
          const repaired = await repairAssessment(
            ai,
            model,
            response.text,
            error instanceof Error ? error.message : "Invalid assessment JSON",
            blueprint,
          );
          parsed = validateGeneratedAssessment(
            parseJson(repaired),
            blueprint,
            record.className,
          );
        }

        const assessment: StoredGeneratedAssessment = {
          id: createReviewId(),
          classId: record.id,
          createdAt: new Date().toISOString(),
          status: "SCHEDULED",
          model,
          ...parsed,
          coveredSessionNumbers: completedSessions.map(
            (session) => session.sessionNumber,
          ),
          skills: blueprint.skills,
          difficulty: blueprint.difficulty,
          questionCounts: blueprint.questionCounts,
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
          eventType: "SUMMATIVE_ASSESSMENT_GENERATED",
          eventLabel: "Summative assessment generated",
          summary: `Generated ${assessment.title} for ${record.className}.`,
          metadata: {
            model,
            coveredUnits: assessment.coveredUnits,
            coveredSessionNumbers: assessment.coveredSessionNumbers,
            skills: assessment.skills,
            difficulty: assessment.difficulty,
            questionCounts: assessment.questionCounts,
          },
          performance: {
            durationMinutes: assessment.durationMinutes,
            totalPoints: assessment.totalPoints,
            completedSessionCount: completedSessions.length,
          },
        });

        return NextResponse.json({
          success: true,
          message: "Summative assessment generated from implemented lessons.",
          assessment,
          assessmentCoach: buildAssessmentCoachState(
            record.roadmapSessions,
            record.assessmentHistory,
          ),
        });
      } catch (error) {
        errors.push(`${model}: ${error instanceof Error ? error.message : "Unknown error"}`);
      }
    }

    throw new Error(
      `Could not generate a valid summative assessment. ${errors.join(" | ")}`,
    );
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
