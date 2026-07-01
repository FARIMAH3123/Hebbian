import mysql from "mysql2/promise";

const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl || !/^mysql(s)?:\/\//i.test(databaseUrl)) {
  console.error("DATABASE_URL must be a MySQL connection string.");
  console.error(
    "Example: DATABASE_URL=mysql://hebbian_user:strong_password@127.0.0.1:3306/hebbian",
  );
  process.exit(1);
}

const statements = [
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

const connection = await mysql.createConnection({
  uri: databaseUrl,
  charset: "utf8mb4",
});

try {
  for (const statement of statements) {
    await connection.query(statement);
  }

  console.log("Hebbian MySQL schema is ready.");
} finally {
  await connection.end();
}
