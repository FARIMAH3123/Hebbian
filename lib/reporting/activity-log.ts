import "server-only";

import { randomUUID } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";

import {
  isMySqlConfigured,
  readActivityEventsFromMySql,
  writeActivityEventToMySql,
} from "@/lib/database/mysql";

export type ActivityActorRole = "Teacher" | "Student" | "System";

export type ActivityEvent = {
  id: string;
  timestamp: string;
  actorRole: ActivityActorRole;
  actorId?: string;
  actorDisplayName?: string;
  teacherSessionId?: string;
  classId?: string;
  className?: string;
  eventType: string;
  eventLabel: string;
  summary: string;
  metadata?: Record<string, unknown>;
  performance?: Record<string, unknown>;
};

export type ActivityEventInput = Omit<ActivityEvent, "id" | "timestamp"> & {
  id?: string;
  timestamp?: string;
};

type ActivityEventFilter = {
  teacherSessionId?: string;
  classIds?: string[];
  limit?: number;
};

const logRoot = path.join(process.cwd(), ".hebbian-logs");
const logPath = path.join(logRoot, "activity-events.jsonl");

function normalizeEvent(input: ActivityEventInput): ActivityEvent {
  return {
    ...input,
    id: input.id ?? randomUUID(),
    timestamp: input.timestamp ?? new Date().toISOString(),
  };
}

async function readLocalActivityEvents() {
  let rawLog = "";

  try {
    rawLog = await readFile(logPath, "utf8");
  } catch {
    return [];
  }

  return rawLog
    .split(/\r?\n/)
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line) as ActivityEvent];
      } catch {
        return [];
      }
    });
}

async function appendLocalActivityEvent(event: ActivityEvent) {
  await mkdir(logRoot, { recursive: true });
  await writeFile(logPath, `${JSON.stringify(event)}\n`, {
    encoding: "utf8",
    flag: "a",
  });
}

function filterEvents(events: ActivityEvent[], filter: ActivityEventFilter) {
  const classIds = new Set(filter.classIds ?? []);
  const limit = filter.limit ?? 200;

  return events
    .filter((event) => {
      if (
        filter.teacherSessionId &&
        event.teacherSessionId !== filter.teacherSessionId &&
        (!event.classId || !classIds.has(event.classId))
      ) {
        return false;
      }

      if (classIds.size > 0 && event.classId && !classIds.has(event.classId)) {
        return false;
      }

      return true;
    })
    .sort((left, right) => right.timestamp.localeCompare(left.timestamp))
    .slice(0, limit);
}

export async function logActivityEvent(input: ActivityEventInput) {
  const event = normalizeEvent(input);

  await appendLocalActivityEvent(event);

  if (isMySqlConfigured()) {
    await writeActivityEventToMySql(event);
  }

  return event;
}

export async function logActivityEventSafe(input: ActivityEventInput) {
  try {
    return await logActivityEvent(input);
  } catch (error) {
    console.error("Hebbian activity logging failed:", error);
    return null;
  }
}

export async function readActivityEvents(filter: ActivityEventFilter = {}) {
  const localEvents = await readLocalActivityEvents();
  const mysqlEvents = isMySqlConfigured()
    ? await readActivityEventsFromMySql(filter.limit ?? 500)
    : [];
  const byId = new Map<string, ActivityEvent>();

  for (const event of localEvents) {
    byId.set(event.id, event);
  }

  for (const event of mysqlEvents) {
    byId.set(event.id, event);
  }

  return filterEvents(Array.from(byId.values()), filter);
}
