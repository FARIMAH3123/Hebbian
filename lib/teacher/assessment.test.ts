import { describe, expect, it } from "vitest";

import {
  DEFAULT_ASSESSMENT_PREFERENCES,
  buildAssessmentCoachState,
  normalizeAssessmentPreferences,
  spacedReviewDurationForSession,
  validateSessionAssessmentTiming,
  validateSpacedReviewOpening,
  type AssessmentDecision,
  type AssessmentPreferences,
} from "./assessment";

describe("assessment preference compatibility", () => {
  it("uses safe defaults for legacy class records", () => {
    expect(normalizeAssessmentPreferences(undefined)).toEqual(
      DEFAULT_ASSESSMENT_PREFERENCES,
    );
  });

  it("preserves an exact 60-minute summative request", () => {
    const preferences: AssessmentPreferences = {
      includeEmbedded: true,
      format: "SUMMATIVE",
      durationMinutes: 60,
    };
    const decision: AssessmentDecision = {
      placement: "DEDICATED_SESSION",
      format: "SUMMATIVE",
      durationMinutes: 60,
      rationale: "Completed unit assessment",
    };

    expect(() =>
      validateSessionAssessmentTiming(
        [
          {
            timingMinutes: 60,
            activityType: "SUMMATIVE_ASSESSMENT",
          },
        ],
        decision,
        preferences,
        90,
      ),
    ).not.toThrow();

    expect(() =>
      validateSessionAssessmentTiming(
        [
          {
            timingMinutes: 5,
            activityType: "SUMMATIVE_ASSESSMENT",
          },
        ],
        decision,
        preferences,
        90,
      ),
    ).toThrow("exactly 60 minutes");
  });

  it("requires embedded checkpoints to be distributed and exact", () => {
    const preferences: AssessmentPreferences = {
      includeEmbedded: true,
      format: "QUICK_QUIZ",
      durationMinutes: 10,
    };
    const decision: AssessmentDecision = {
      placement: "EMBEDDED",
      format: "QUICK_QUIZ",
      durationMinutes: 10,
      rationale: "Check understanding before advancing",
    };

    expect(() =>
      validateSessionAssessmentTiming(
        [
          { timingMinutes: 15, activityType: "LEARNING" },
          { timingMinutes: 5, activityType: "FORMATIVE_CHECKPOINT" },
          { timingMinutes: 15, activityType: "LEARNING" },
          { timingMinutes: 5, activityType: "FORMATIVE_CHECKPOINT" },
          { timingMinutes: 5, activityType: "LEARNING" },
        ],
        decision,
        preferences,
        45,
      ),
    ).not.toThrow();

    expect(() =>
      validateSessionAssessmentTiming(
        [
          { timingMinutes: 35, activityType: "LEARNING" },
          { timingMinutes: 10, activityType: "FORMATIVE_CHECKPOINT" },
        ],
        decision,
        preferences,
        45,
      ),
    ).toThrow("at least two distributed checkpoints");
  });

  it("rejects assessment activities when the teacher disables assessment", () => {
    expect(() =>
      validateSessionAssessmentTiming(
        [
          { timingMinutes: 35, activityType: "LEARNING" },
          { timingMinutes: 10, activityType: "FORMATIVE_CHECKPOINT" },
        ],
        {
          placement: "NONE",
          format: "QUICK_QUIZ",
          durationMinutes: 0,
          rationale: "Disabled",
        },
        DEFAULT_ASSESSMENT_PREFERENCES,
        45,
      ),
    ).toThrow("assessment activities were added");
  });
});

describe("adaptive spaced review", () => {
  it("selects 10 minutes for 45-minute sessions and 15 otherwise", () => {
    expect(spacedReviewDurationForSession(45)).toBe(10);
    expect(spacedReviewDurationForSession(60)).toBe(15);
    expect(spacedReviewDurationForSession(90)).toBe(15);
  });

  it("requires the exact review block first", () => {
    expect(() =>
      validateSpacedReviewOpening(
        [
          { timingMinutes: 10, activityType: "SPACED_REVIEW" },
          { timingMinutes: 35, activityType: "LEARNING" },
        ],
        true,
        10,
      ),
    ).not.toThrow();

    expect(() =>
      validateSpacedReviewOpening(
        [
          { timingMinutes: 10, activityType: "LEARNING" },
          { timingMinutes: 10, activityType: "SPACED_REVIEW" },
        ],
        true,
        10,
      ),
    ).toThrow("first activity");
  });
});

describe("cognitive coach", () => {
  const sessions = [
    { sessionNumber: 1, unit: "Unit 1", status: "COMPLETED" },
    { sessionNumber: 2, unit: "Unit 1", status: "COMPLETED" },
    { sessionNumber: 3, unit: "Unit 1", status: "IN_PROGRESS" },
    { sessionNumber: 4, unit: "Unit 2", status: "NOT_STARTED" },
  ];

  it("triggers after two completed sessions in the same unit", () => {
    const coach = buildAssessmentCoachState(sessions, []);

    expect(coach.shouldRecommendSummative).toBe(true);
    expect(coach.completedConceptSessions).toBe(2);
    expect(coach.recommendedUnits).toEqual(["Unit 1"]);
  });

  it("does not count generated but incomplete sessions", () => {
    const coach = buildAssessmentCoachState(
      sessions.map((session) => ({
        ...session,
        status: session.sessionNumber === 2 ? "IN_PROGRESS" : session.status,
      })),
      [],
    );

    expect(coach.shouldRecommendSummative).toBe(false);
  });

  it("suppresses the recommendation after those sessions are assessed", () => {
    const coach = buildAssessmentCoachState(sessions, [
      { coveredSessionNumbers: [1, 2] },
    ]);

    expect(coach.shouldRecommendSummative).toBe(false);
    expect(coach.completedConceptSessions).toBe(0);
  });
});
