import "server-only";

import mysql, {
  type Pool,
  type ResultSetHeader,
  type RowDataPacket,
} from "mysql2/promise";

import type { ActivityEvent } from "@/lib/reporting/activity-log";
import type { StoredCurriculumClass } from "@/lib/teacher/curriculum-store";

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS users (
    user_id VARCHAR(64) PRIMARY KEY,
    role ENUM('Teacher', 'Student') NOT NULL,
    name VARCHAR(160) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS classes (
    class_id VARCHAR(160) PRIMARY KEY,
    teacher_id VARCHAR(64) NULL,
    teacher_session_id VARCHAR(160) NULL,
    class_name VARCHAR(220) NOT NULL,
    class_invite_code VARCHAR(32) NOT NULL UNIQUE,
    subject VARCHAR(80) NOT NULL DEFAULT 'English (ESL/TEFL)',
    record_json JSON NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_classes_teacher_session (teacher_session_id),
    INDEX idx_classes_teacher_id (teacher_id),
    CONSTRAINT fk_classes_teacher
      FOREIGN KEY (teacher_id) REFERENCES users(user_id)
      ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS class_roster (
    student_id VARCHAR(64) NOT NULL,
    class_id VARCHAR(160) NOT NULL,
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM('ACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
    PRIMARY KEY (student_id, class_id),
    CONSTRAINT fk_class_roster_student
      FOREIGN KEY (student_id) REFERENCES users(user_id)
      ON DELETE CASCADE,
    CONSTRAINT fk_class_roster_class
      FOREIGN KEY (class_id) REFERENCES classes(class_id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS cognitive_telemetry (
    log_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(64) NOT NULL,
    class_id VARCHAR(160) NOT NULL,
    timestamp DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    topic_tag VARCHAR(120) NOT NULL,
    assessment_score FLOAT NOT NULL,
    time_spent_secs INT NOT NULL,
    llm_raw_feedback JSON NULL,
    INDEX idx_cognitive_student_time (student_id, timestamp),
    INDEX idx_cognitive_class_topic (class_id, topic_tag),
    CONSTRAINT fk_cognitive_student
      FOREIGN KEY (student_id) REFERENCES users(user_id)
      ON DELETE CASCADE,
    CONSTRAINT fk_cognitive_class
      FOREIGN KEY (class_id) REFERENCES classes(class_id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS user_activity_logs (
    event_id VARCHAR(80) PRIMARY KEY,
    event_timestamp DATETIME(3) NOT NULL,
    actor_role ENUM('Teacher', 'Student', 'System') NOT NULL,
    actor_id VARCHAR(160) NULL,
    actor_display_name VARCHAR(180) NULL,
    teacher_session_id VARCHAR(160) NULL,
    class_id VARCHAR(160) NULL,
    class_name VARCHAR(220) NULL,
    event_type VARCHAR(80) NOT NULL,
    event_label VARCHAR(180) NOT NULL,
    summary TEXT NOT NULL,
    metadata_json JSON NULL,
    performance_json JSON NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_activity_teacher_time (teacher_session_id, event_timestamp),
    INDEX idx_activity_class_time (class_id, event_timestamp),
    INDEX idx_activity_actor_time (actor_role, actor_id, event_timestamp),
    CONSTRAINT fk_activity_class
      FOREIGN KEY (class_id) REFERENCES classes(class_id)
      ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

let pool: Pool | null = null;
let schemaReady: Promise<void> | null = null;

function getDatabaseUrl() {
  return process.env.DATABASE_URL?.trim() ?? "";
}

export function isMySqlConfigured() {
  return /^mysql(s)?:\/\//i.test(getDatabaseUrl());
}

function getPool() {
  if (!isMySqlConfigured()) {
    throw new Error("DATABASE_URL must be a MySQL connection string.");
  }

  if (!pool) {
    pool = mysql.createPool({
      uri: getDatabaseUrl(),
      charset: "utf8mb4",
      connectionLimit: 10,
      enableKeepAlive: true,
      namedPlaceholders: true,
      waitForConnections: true,
    });
  }

  return pool;
}

export async function ensureMySqlSchema() {
  if (!isMySqlConfigured()) {
    return false;
  }

  schemaReady ??= (async () => {
    const connection = await getPool().getConnection();

    try {
      for (const statement of schemaStatements) {
        await connection.query(statement);
      }
    } finally {
      connection.release();
    }
  })();

  await schemaReady;
  return true;
}

function parseJsonColumn(value: unknown) {
  if (typeof value === "string") {
    return JSON.parse(value) as StoredCurriculumClass;
  }

  return value as StoredCurriculumClass;
}

type ClassRecordRow = RowDataPacket & {
  record_json: unknown;
};

type ActivityEventRow = RowDataPacket & {
  event_id: string;
  event_timestamp: Date | string;
  actor_role: ActivityEvent["actorRole"];
  actor_id: string | null;
  actor_display_name: string | null;
  teacher_session_id: string | null;
  class_id: string | null;
  class_name: string | null;
  event_type: string;
  event_label: string;
  summary: string;
  metadata_json: unknown;
  performance_json: unknown;
};

export async function readClassRecordFromMySql(classId: string) {
  if (!(await ensureMySqlSchema())) {
    return null;
  }

  const [rows] = await getPool().execute<ClassRecordRow[]>(
    "SELECT record_json FROM classes WHERE class_id = :classId LIMIT 1",
    { classId },
  );

  return rows[0] ? parseJsonColumn(rows[0].record_json) : null;
}

export async function readAllClassRecordsFromMySql() {
  if (!(await ensureMySqlSchema())) {
    return [];
  }

  const [rows] = await getPool().execute<ClassRecordRow[]>(
    "SELECT record_json FROM classes ORDER BY created_at DESC",
  );

  return rows.map((row) => parseJsonColumn(row.record_json));
}

export async function writeClassRecordToMySql(record: StoredCurriculumClass) {
  if (!(await ensureMySqlSchema())) {
    return false;
  }

  const teacherId = record.teacherSessionId
    ? `teacher:${record.teacherSessionId}`
    : null;
  const teacherName = record.teacherDisplayName ?? "Hebbian Teacher";
  const recordJson = JSON.stringify(record);

  const connection = await getPool().getConnection();

  try {
    await connection.beginTransaction();

    if (teacherId) {
      await connection.execute<ResultSetHeader>(
        `INSERT INTO users (user_id, role, name)
         VALUES (:teacherId, 'Teacher', :teacherName)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        { teacherId, teacherName },
      );
    }

    await connection.execute<ResultSetHeader>(
      `INSERT INTO classes (
        class_id,
        teacher_id,
        teacher_session_id,
        class_name,
        class_invite_code,
        subject,
        record_json
      )
      VALUES (
        :classId,
        :teacherId,
        :teacherSessionId,
        :className,
        :classInviteCode,
        :subject,
        :recordJson
      )
      ON DUPLICATE KEY UPDATE
        teacher_id = VALUES(teacher_id),
        teacher_session_id = VALUES(teacher_session_id),
        class_name = VALUES(class_name),
        class_invite_code = VALUES(class_invite_code),
        subject = VALUES(subject),
        record_json = VALUES(record_json)`,
      {
        classId: record.id,
        teacherId,
        teacherSessionId: record.teacherSessionId ?? null,
        className: record.className,
        classInviteCode: record.classJoinCode,
        subject: record.subject,
        recordJson,
      },
    );

    for (const student of record.studentProfiles) {
      await connection.execute<ResultSetHeader>(
        `INSERT INTO users (user_id, role, name)
         VALUES (:studentId, 'Student', :studentName)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        {
          studentId: student.id,
          studentName: student.displayName,
        },
      );
      await connection.execute<ResultSetHeader>(
        `INSERT INTO class_roster (student_id, class_id, status)
         VALUES (:studentId, :classId, :status)
         ON DUPLICATE KEY UPDATE status = VALUES(status)`,
        {
          studentId: student.id,
          classId: record.id,
          status: student.status,
        },
      );
    }

    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

function parseOptionalJson(value: unknown) {
  if (!value) {
    return undefined;
  }

  if (typeof value === "string") {
    return JSON.parse(value) as Record<string, unknown>;
  }

  return value as Record<string, unknown>;
}

function toMySqlDateTime(value: string) {
  return value.replace("T", " ").replace("Z", "").slice(0, 23);
}

export async function writeActivityEventToMySql(event: ActivityEvent) {
  if (!(await ensureMySqlSchema())) {
    return false;
  }

  await getPool().execute<ResultSetHeader>(
    `INSERT INTO user_activity_logs (
      event_id,
      event_timestamp,
      actor_role,
      actor_id,
      actor_display_name,
      teacher_session_id,
      class_id,
      class_name,
      event_type,
      event_label,
      summary,
      metadata_json,
      performance_json
    )
    VALUES (
      :eventId,
      :eventTimestamp,
      :actorRole,
      :actorId,
      :actorDisplayName,
      :teacherSessionId,
      :classId,
      :className,
      :eventType,
      :eventLabel,
      :summary,
      :metadataJson,
      :performanceJson
    )
    ON DUPLICATE KEY UPDATE
      event_timestamp = VALUES(event_timestamp),
      actor_role = VALUES(actor_role),
      actor_id = VALUES(actor_id),
      actor_display_name = VALUES(actor_display_name),
      teacher_session_id = VALUES(teacher_session_id),
      class_id = VALUES(class_id),
      class_name = VALUES(class_name),
      event_type = VALUES(event_type),
      event_label = VALUES(event_label),
      summary = VALUES(summary),
      metadata_json = VALUES(metadata_json),
      performance_json = VALUES(performance_json)`,
    {
      eventId: event.id,
      eventTimestamp: toMySqlDateTime(event.timestamp),
      actorRole: event.actorRole,
      actorId: event.actorId ?? null,
      actorDisplayName: event.actorDisplayName ?? null,
      teacherSessionId: event.teacherSessionId ?? null,
      classId: event.classId ?? null,
      className: event.className ?? null,
      eventType: event.eventType,
      eventLabel: event.eventLabel,
      summary: event.summary,
      metadataJson: event.metadata ? JSON.stringify(event.metadata) : null,
      performanceJson: event.performance
        ? JSON.stringify(event.performance)
        : null,
    },
  );

  return true;
}

export async function readActivityEventsFromMySql(limit = 500) {
  if (!(await ensureMySqlSchema())) {
    return [];
  }

  const [rows] = await getPool().execute<ActivityEventRow[]>(
    `SELECT *
     FROM user_activity_logs
     ORDER BY event_timestamp DESC
     LIMIT :limit`,
    { limit },
  );

  return rows.map((row) => ({
    id: row.event_id,
    timestamp:
      row.event_timestamp instanceof Date
        ? row.event_timestamp.toISOString()
        : new Date(row.event_timestamp).toISOString(),
    actorRole: row.actor_role,
    actorId: row.actor_id ?? undefined,
    actorDisplayName: row.actor_display_name ?? undefined,
    teacherSessionId: row.teacher_session_id ?? undefined,
    classId: row.class_id ?? undefined,
    className: row.class_name ?? undefined,
    eventType: row.event_type,
    eventLabel: row.event_label,
    summary: row.summary,
    metadata: parseOptionalJson(row.metadata_json),
    performance: parseOptionalJson(row.performance_json),
  })) satisfies ActivityEvent[];
}
