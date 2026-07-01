# Current State

## What Exists

- Hebbian is now a single Next.js product served at `http://localhost:3000`.
- The retired Python frontend entrypoints have been removed so Hebbian has one product surface.
- `/teacher/dashboard` owns the teacher flow: welcome gate, educator class creation, class-code hub, and per-class workspace.
- `/student/dashboard` owns student self-enrollment by class code, student profile loading, assignment display, attempts, and learning feedback.
- The local JSON class store under `.hoopoe-data/classes` still powers the MVP class/curriculum workflow.
- `hebbian_database.py` and `hebbian.db` remain as a local SQLite/Pandas telemetry layer for future ML analysis, not as a separate frontend.

## Current Architecture

- Persian/Farsi UI is RTL; generated English lesson, roadmap, quiz, and textbook content stays LTR.
- Teachers create a class identity first. Hebbian generates a shareable class join code before any lesson-planning engine appears.
- Lesson planning, methodology selection, PDF upload, assessment configuration, student roster, publishing, reviews, and analytics are hidden inside the selected class workspace.
- Students join with their own display name and the teacher's class code. Their profile appears in the teacher's class roster automatically.
- Gemini calls run only from server routes through `GEMINI_API_KEY`.

## Next Refactor Needs

- Migrate the temporary `.hoopoe-data` directory name to a Hebbian-branded data path without breaking existing local records.
- Decide when to replace the JSON MVP store with the SQLite schema for the production app layer.
- Add a real authentication model for teachers and students; the current teacher ownership is browser-local MVP state.
