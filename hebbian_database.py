"""Local SQLite data layer for Hebbian's ML-ready learning telemetry.

This module intentionally uses local SQLite only. The Cognitive_Telemetry table is
structured as time-series fuel for future forgetting-curve, spaced-repetition, and
sequence-model analysis with Pandas.
"""

from __future__ import annotations

import json
import secrets
import sqlite3
import string
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd


DB_PATH = Path(__file__).resolve().parent / "hebbian.db"
INVITE_ALPHABET = string.ascii_uppercase + string.digits


def get_connection(db_path: str | Path = DB_PATH) -> sqlite3.Connection:
    """Open a SQLite connection with foreign-key checks enabled."""
    connection = sqlite3.connect(db_path)
    connection.execute("PRAGMA foreign_keys = ON;")
    return connection


def initialize_database(db_path: str | Path = DB_PATH) -> None:
    """Create the Hebbian local database schema if it does not exist."""
    with closing(get_connection(db_path)) as connection:
        try:
            cursor = connection.cursor()
            cursor.executescript(
                """
                CREATE TABLE IF NOT EXISTS Users (
                    User_ID INTEGER PRIMARY KEY AUTOINCREMENT,
                    Role TEXT NOT NULL CHECK (Role IN ('Teacher', 'Student')),
                    Name TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS Classes (
                    Class_ID INTEGER PRIMARY KEY AUTOINCREMENT,
                    Teacher_ID INTEGER NOT NULL,
                    Class_Name TEXT NOT NULL,
                    Class_Invite_Code TEXT NOT NULL UNIQUE,
                    FOREIGN KEY (Teacher_ID)
                        REFERENCES Users (User_ID)
                        ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS Class_Roster (
                    Student_ID INTEGER NOT NULL,
                    Class_ID INTEGER NOT NULL,
                    PRIMARY KEY (Student_ID, Class_ID),
                    FOREIGN KEY (Student_ID)
                        REFERENCES Users (User_ID)
                        ON DELETE CASCADE,
                    FOREIGN KEY (Class_ID)
                        REFERENCES Classes (Class_ID)
                        ON DELETE CASCADE
                );

                CREATE TABLE IF NOT EXISTS Cognitive_Telemetry (
                    Log_ID INTEGER PRIMARY KEY AUTOINCREMENT,
                    Student_ID INTEGER NOT NULL,
                    Class_ID INTEGER NOT NULL,
                    Timestamp DATETIME NOT NULL,
                    Topic_Tag TEXT NOT NULL,
                    Assessment_Score REAL NOT NULL,
                    Time_Spent_Secs INTEGER NOT NULL,
                    LLM_Raw_Feedback TEXT NOT NULL,
                    FOREIGN KEY (Student_ID)
                        REFERENCES Users (User_ID)
                        ON DELETE CASCADE,
                    FOREIGN KEY (Class_ID)
                        REFERENCES Classes (Class_ID)
                        ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS idx_classes_invite_code
                    ON Classes (Class_Invite_Code);

                CREATE INDEX IF NOT EXISTS idx_roster_student
                    ON Class_Roster (Student_ID);

                CREATE INDEX IF NOT EXISTS idx_telemetry_student_time
                    ON Cognitive_Telemetry (Student_ID, Timestamp);

                CREATE INDEX IF NOT EXISTS idx_telemetry_topic_time
                    ON Cognitive_Telemetry (Topic_Tag, Timestamp);
                """
            )
            connection.commit()
        except sqlite3.Error:
            connection.rollback()
            raise


def create_user(role: str, name: str, db_path: str | Path = DB_PATH) -> int:
    """Create a Teacher or Student user and return User_ID."""
    if role not in {"Teacher", "Student"}:
        raise ValueError("role must be 'Teacher' or 'Student'.")

    cleaned_name = name.strip()
    if not cleaned_name:
        raise ValueError("name is required.")

    initialize_database(db_path)
    with closing(get_connection(db_path)) as connection:
        try:
            cursor = connection.execute(
                "INSERT INTO Users (Role, Name) VALUES (?, ?);",
                (role, cleaned_name),
            )
            connection.commit()
            return int(cursor.lastrowid)
        except sqlite3.Error:
            connection.rollback()
            raise


def _user_has_role(
    user_id: int,
    role: str,
    connection: sqlite3.Connection,
) -> bool:
    row = connection.execute(
        "SELECT 1 FROM Users WHERE User_ID = ? AND Role = ?;",
        (user_id, role),
    ).fetchone()
    return row is not None


def _generate_invite_code() -> str:
    return "".join(secrets.choice(INVITE_ALPHABET) for _ in range(6))


def _generate_unique_invite_code(connection: sqlite3.Connection) -> str:
    for _ in range(100):
        code = _generate_invite_code()
        exists = connection.execute(
            "SELECT 1 FROM Classes WHERE Class_Invite_Code = ?;",
            (code,),
        ).fetchone()
        if exists is None:
            return code

    raise RuntimeError("Could not generate a unique class invite code.")


def generate_class(
    teacher_id: int,
    class_name: str,
    db_path: str | Path = DB_PATH,
) -> dict[str, Any]:
    """Generate a 6-character invite code and save a class to the database."""
    cleaned_name = class_name.strip()
    if not cleaned_name:
        raise ValueError("class_name is required.")

    initialize_database(db_path)
    with closing(get_connection(db_path)) as connection:
        try:
            if not _user_has_role(teacher_id, "Teacher", connection):
                raise ValueError("teacher_id must reference a Teacher user.")

            invite_code = _generate_unique_invite_code(connection)
            cursor = connection.execute(
                """
                INSERT INTO Classes
                    (Teacher_ID, Class_Name, Class_Invite_Code)
                VALUES (?, ?, ?);
                """,
                (teacher_id, cleaned_name, invite_code),
            )
            connection.commit()
            return {
                "Class_ID": int(cursor.lastrowid),
                "Teacher_ID": teacher_id,
                "Class_Name": cleaned_name,
                "Class_Invite_Code": invite_code,
            }
        except (sqlite3.Error, ValueError):
            connection.rollback()
            raise


def student_join_class(
    student_id: int,
    invite_code: str,
    db_path: str | Path = DB_PATH,
) -> dict[str, Any]:
    """Bind a Student user to the class matching invite_code."""
    cleaned_code = invite_code.strip().upper()
    if not cleaned_code:
        raise ValueError("invite_code is required.")

    initialize_database(db_path)
    with closing(get_connection(db_path)) as connection:
        try:
            if not _user_has_role(student_id, "Student", connection):
                raise ValueError("student_id must reference a Student user.")

            class_row = connection.execute(
                """
                SELECT Class_ID, Teacher_ID, Class_Name, Class_Invite_Code
                FROM Classes
                WHERE Class_Invite_Code = ?;
                """,
                (cleaned_code,),
            ).fetchone()

            if class_row is None:
                raise LookupError("No class exists for this invite code.")

            class_id, teacher_id, class_name, class_invite_code = class_row
            connection.execute(
                """
                INSERT OR IGNORE INTO Class_Roster (Student_ID, Class_ID)
                VALUES (?, ?);
                """,
                (student_id, class_id),
            )
            connection.commit()
            return {
                "Student_ID": student_id,
                "Class_ID": class_id,
                "Teacher_ID": teacher_id,
                "Class_Name": class_name,
                "Class_Invite_Code": class_invite_code,
            }
        except (sqlite3.Error, ValueError, LookupError):
            connection.rollback()
            raise


def log_cognitive_event(
    student_id: int,
    class_id: int,
    topic_tag: str,
    assessment_score: float,
    time_spent_secs: int,
    llm_raw_feedback: dict[str, Any] | list[Any] | str,
    timestamp: datetime | None = None,
    db_path: str | Path = DB_PATH,
) -> int:
    """Log one assessment/learning event into Cognitive_Telemetry."""
    cleaned_topic = topic_tag.strip().lower()
    if not cleaned_topic:
        raise ValueError("topic_tag is required.")

    score = float(assessment_score)
    if score < 0:
        raise ValueError("assessment_score cannot be negative.")

    seconds = int(time_spent_secs)
    if seconds < 0:
        raise ValueError("time_spent_secs cannot be negative.")

    feedback_json = (
        llm_raw_feedback
        if isinstance(llm_raw_feedback, str)
        else json.dumps(llm_raw_feedback, ensure_ascii=False)
    )
    event_time = timestamp or datetime.now(timezone.utc)
    timestamp_text = event_time.isoformat()

    initialize_database(db_path)
    with closing(get_connection(db_path)) as connection:
        try:
            roster_row = connection.execute(
                """
                SELECT 1
                FROM Class_Roster
                WHERE Student_ID = ? AND Class_ID = ?;
                """,
                (student_id, class_id),
            ).fetchone()
            if roster_row is None:
                raise ValueError("student_id is not enrolled in class_id.")

            cursor = connection.execute(
                """
                INSERT INTO Cognitive_Telemetry (
                    Student_ID,
                    Class_ID,
                    Timestamp,
                    Topic_Tag,
                    Assessment_Score,
                    Time_Spent_Secs,
                    LLM_Raw_Feedback
                )
                VALUES (?, ?, ?, ?, ?, ?, ?);
                """,
                (
                    student_id,
                    class_id,
                    timestamp_text,
                    cleaned_topic,
                    score,
                    seconds,
                    feedback_json,
                ),
            )
            connection.commit()
            return int(cursor.lastrowid)
        except (sqlite3.Error, ValueError):
            connection.rollback()
            raise


def get_student_learning_curve(
    student_id: int,
    db_path: str | Path = DB_PATH,
) -> pd.DataFrame:
    """Return one student's time-series telemetry as a Pandas DataFrame."""
    initialize_database(db_path)
    query = """
        SELECT
            ct.Log_ID,
            ct.Student_ID,
            u.Name AS Student_Name,
            ct.Class_ID,
            c.Class_Name,
            ct.Timestamp,
            ct.Topic_Tag,
            ct.Assessment_Score,
            ct.Time_Spent_Secs,
            ct.LLM_Raw_Feedback
        FROM Cognitive_Telemetry ct
        JOIN Users u ON u.User_ID = ct.Student_ID
        JOIN Classes c ON c.Class_ID = ct.Class_ID
        WHERE ct.Student_ID = ?
        ORDER BY ct.Timestamp ASC, ct.Log_ID ASC;
    """

    with closing(get_connection(db_path)) as connection:
        frame = pd.read_sql_query(
            query,
            connection,
            params=(student_id,),
            parse_dates=["Timestamp"],
        )

    return frame


if __name__ == "__main__":
    initialize_database()
    print(f"Hebbian local database ready: {DB_PATH}")
