import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextResponse, type NextRequest } from "next/server";

import { readClassCurriculum } from "@/lib/teacher/curriculum-store";
import { buildSessionAssessmentContext } from "@/lib/teacher/session-assessment-context";
import { logActivityEventSafe } from "@/lib/reporting/activity-log";

export const runtime = "nodejs";

const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash";
const fallbackModels = ["gemini-2.5-flash", "gemini-flash-latest"];
const modelCandidates = Array.from(new Set([primaryModel, ...fallbackModels]));

const stringListSchema: Schema = {
  type: Type.ARRAY,
  items: { type: Type.STRING },
};

const brainstormSchema: Schema = {
  type: Type.OBJECT,
  required: [
    "suggestedTopics",
    "weakSkillTargets",
    "recommendedQuestionStyles",
    "rationale",
  ],
  properties: {
    suggestedTopics: {
      type: Type.ARRAY,
      minItems: "1",
      items: {
        type: Type.OBJECT,
        required: ["topic", "objective", "rationale", "suggestedQuestionStyles"],
        properties: {
          topic: { type: Type.STRING },
          objective: { type: Type.STRING },
          rationale: { type: Type.STRING },
          suggestedQuestionStyles: stringListSchema,
        },
      },
    },
    weakSkillTargets: stringListSchema,
    recommendedQuestionStyles: stringListSchema,
    rationale: { type: Type.STRING },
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

function parseJson(text: string) {
  return JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""),
  ) as unknown;
}

function parseBrainstorm(value: unknown) {
  const root = readObject(value);
  const suggestedTopics = Array.isArray(root.suggestedTopics)
    ? root.suggestedTopics.map((item) => {
        const topic = readObject(item);
        return {
          topic: readString(topic.topic),
          objective: readString(topic.objective),
          rationale: readString(topic.rationale),
          suggestedQuestionStyles: readStringArray(
            topic.suggestedQuestionStyles,
          ),
        };
      })
    : [];

  if (suggestedTopics.length === 0 || suggestedTopics.some((item) => !item.topic)) {
    throw new Error("Brainstorm response did not include usable topics.");
  }

  return {
    suggestedTopics,
    weakSkillTargets: readStringArray(root.weakSkillTargets),
    recommendedQuestionStyles: readStringArray(root.recommendedQuestionStyles),
    rationale: readString(root.rationale),
  };
}

function createPrompt(context: ReturnType<typeof buildSessionAssessmentContext>) {
  return `
You are an expert English assessment co-designer for an Iranian English teacher.
Brainstorm assessable quiz topics from the implemented/current session only.

Rules:
- Return English educational content only.
- Use only the lesson/session evidence below.
- Do not assess locked future roadmap content or untouched textbook content.
- Do not include student names.
- Recommend question styles that fit the class level and the teacher's actual lesson.

Session assessment context:
${JSON.stringify(context, null, 2)}
`;
}

export async function POST(request: NextRequest) {
  try {
    const payload = readObject(await request.json());
    const classId = readString(payload.classId);
    const sessionNumber = Number(payload.sessionNumber);

    if (!classId) {
      return NextResponse.json(
        { success: false, message: "Class id is required." },
        { status: 400 },
      );
    }

    const record = await readClassCurriculum(classId);
    let context: ReturnType<typeof buildSessionAssessmentContext>;

    try {
      context = buildSessionAssessmentContext(
        record,
        Number.isInteger(sessionNumber) ? sessionNumber : undefined,
      );
    } catch (error) {
      throw new HttpError(
        error instanceof Error ? error.message : "Session context is invalid.",
        400,
      );
    }
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = createPrompt(context);
    const errors: string[] = [];

    for (const model of modelCandidates) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          config: {
            responseMimeType: "application/json",
            responseSchema: brainstormSchema,
            temperature: 0.25,
          },
        });

        if (!response.text) {
          throw new Error("Gemini returned an empty brainstorm response.");
        }

        const brainstorm = parseBrainstorm(parseJson(response.text));

        await logActivityEventSafe({
          actorRole: "Teacher",
          actorId: record.teacherSessionId,
          actorDisplayName: record.teacherDisplayName,
          teacherSessionId: record.teacherSessionId,
          classId: record.id,
          className: record.className,
          eventType: "ASSESSMENT_BRAINSTORM_GENERATED",
          eventLabel: "Assessment brainstorm generated",
          summary: `Generated assessment topic ideas for session ${context.session.sessionNumber}.`,
          metadata: {
            model,
            sessionNumber: context.session.sessionNumber,
            topic: context.session.topic,
            suggestedTopicCount: brainstorm.suggestedTopics.length,
          },
        });

        return NextResponse.json({
          success: true,
          message: "Assessment brainstorm generated.",
          context,
          brainstorm,
        });
      } catch (error) {
        errors.push(
          `${model}: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    }

    throw new Error(`Could not generate brainstorm. ${errors.join(" | ")}`);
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
