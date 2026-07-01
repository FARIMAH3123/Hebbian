# Hebbian Project Memory

This file is the persistent project memory and pre-execution checklist for Hebbian. Read this file and `doc/DESIGN_RESOURCES.md` before making code, UI, architecture, or content changes.

## Pre-Execution Checklist

1. Read `doc/AGENTS.md` completely.
2. Read `doc/DESIGN_RESOURCES.md` completely.
3. Confirm the requested work follows the critical global rules below.
4. For UI work, reuse any registered design resource verbatim.
5. After execution, append only new durable facts, constraints, or decisions to the Dynamic Memory Log.
6. Never record API keys, passwords, tokens, student personal data, or other secrets in documentation.

## Critical Global Rules

- **Canonical product name:** The platform is **Hebbian**. The previous name, Hoopoe, is retired. Existing Hoopoe references are migration debt and must not be introduced into new work.
- **Core mission:** Build a neuroscience-based EdTech platform for children using Hebbian Learning principles: repeated, meaningful co-activation should strengthen learning pathways.
- **Product audience:** The platform serves children as learners and the teachers who guide them. The current market context is Iranian English education.
- **Scientific theme:** Neuroscience and Hebbian Learning must inform learning flows, feedback, progression, and interface behavior. Scientific language must remain responsible and must not overstate evidence.
- **Learning-feedback metaphor:** When a student completes a meaningful learning step, the UI must communicate strengthened learning by showing two or more neurons forming or strengthening a connection. The effect must correspond to actual progress, not run as unrelated decoration.
- **Accessibility:** Neuron animations must include a reduced-motion alternative and a clear non-animated completion signal. Progress cannot be communicated by animation or color alone.
- **Bidirectional language architecture:** Platform navigation, controls, and instructions are Persian/Farsi and RTL. English lesson plans, textbook content, quizzes, and generated educational content are explicitly English and LTR.
- **Technology baseline:** Use Next.js App Router, React, TypeScript, and Tailwind CSS. AI calls use Google Gemini from server-only code through `GEMINI_API_KEY`.
- **Data isolation:** Every class owns independent curriculum assets, progress, lesson plans, session history, and teacher feedback. One class must never read or overwrite another class's state.
- **Adaptive planning:** Teacher-reported classroom reality is the source of truth. Future sessions must adapt to completed work, unfinished content, student difficulty, pacing, and skipped activities.
- **Design resource immutability:** Any code snippet, SVG, animation, token set, or component asset registered in `doc/DESIGN_RESOURCES.md` must be copied verbatim when implemented. Do not optimize or alter a registered asset. Add a new version instead.
- **Resource Design authority:** The `RESOURCE DESIGN` folder is a read-only design authority. Do not modify, rename, move, delete, or rewrite anything inside it. Do not invent CSS independently; UI styling and CSS must be based only on the approved Resource Design materials or registered design resources.

## Current State & Progress

- The active application lives in the `HEBBIAN` project directory.
- A Next.js 16 App Router foundation exists with React 19, TypeScript, Tailwind CSS 4, ESLint, and `@google/genai`.
- The root layout supports Persian RTL presentation with Vazirmatn loaded from bundled `@fontsource/vazirmatn` assets; generated English educational content uses LTR containers.
- The teacher dashboard supports dynamic multi-class onboarding, class-specific PDF uploads, proficiency and timing constraints, and explicit curriculum starting points by unit, chapter, and topic.
- Gemini generates a remaining-session roadmap plus one detailed current session. JSON output is schema constrained and includes malformed-response repair handling.
- Teachers can submit session reviews describing completed work, unfinished work, progress percentage, student struggles, skipped activities, pacing, and notes.
- Class progress, roadmap session states, feedback history, regeneration history, and uploaded curriculum assets are stored independently in the local `.hoopoe-data` MVP store.
- Future sessions remain locked until the active session is reviewed and marked complete. Completed sessions retain history while the next session is regenerated from actual classroom progress.
- A class progress API exists at `/api/teacher/classes/[classId]/progress`; onboarding and session-review APIs are also implemented.
- The sole served teacher product surface is the Next.js dashboard at `/teacher/dashboard` on the Hebbian app. Retired Python frontend entrypoints have been removed and must not be recreated.
- The Next.js teacher dashboard now gates planning by subject, exposes four source-informed English teaching methodologies, carries the selected methodology through onboarding and adaptive review prompts, and renders generated work in the fixed order Lesson Plan, Post-Class Feedback, Next Action Gateway, then collapsed Roadmap.
- Detailed lesson activities now carry schema-validated `pdfDocumentIndex` and `pdfPageReference` fields. Verified references render through the class-scoped `/api/teacher/classes/[classId]/pdf-page` endpoint; missing, invalid, or out-of-range references return a stable placeholder image.
- The detailed lesson plan is a scoped soft-light reading surface inside the dark teacher workspace. Activity text uses a 3:1 desktop layout beside the referenced textbook-page preview and collapses to one column without horizontal overflow on mobile.
- Each class now persists independent assessment preferences and generated summative assessments. Lesson activities are typed for learning, formative checkpoints, spaced review, dedicated assessment, or summative assessment.
- The teacher can request embedded assessment with an exact 10, 15, 30, or 60 minute budget. Gemini chooses embedded or dedicated placement, but server validation prevents format or duration drift and rejects plans that exceed the session.
- Completed teacher feedback can request an adaptive spaced-review opening. Forty-five-minute sessions reserve exactly 10 minutes; sessions of 60 minutes or longer reserve exactly 15 minutes.
- The Cognitive Coach recommends a summative assessment after two reviewed and completed concept sessions in one unit. Generated-but-uncompleted sessions do not count, and scheduled summative assessments suppress duplicate recommendations for covered sessions.
- Teachers can generate a complete summative package from manually selected completed units. The package includes questions, answer key, teacher guidance, and an exact-points rubric grounded only in implemented lesson plans and recorded outcomes.
- The detailed lesson surface begins with the registered energetic session timeline, generated directly from the ordered activity array so visual order and detailed order cannot diverge.
- Every session timeline step is now a keyboard-accessible dialog trigger. The modal makes the page inert, blurs the background, and presents the activity summary, teacher role, student role, neuroscience rationale, timing, activity type, and class-scoped textbook page preview.
- The old always-expanded activity-card stack beneath the timeline is removed; the clickable timeline is the canonical activity-detail interaction. Escape, backdrop click, and the close control dismiss the modal and focus returns to the originating step.
- The home, teacher, and student surfaces use the Hebbian scientific design system: cosmic-black work surfaces, electric cognitive-state colors, telemetry labels, and the connected-neuron logo.
- The student dashboard includes a knowledge network and an interactive synaptic exercise. A correct answer visibly forms a neural connection; reduced-motion users receive the strengthened static state and textual confirmation.
- The teacher-student connection now uses student-led enrollment. Each class has a teacher-defined identity/join code created at the start of onboarding; students enter that code and their display name in `/student/dashboard`, then their profile appears automatically in the teacher's class roster.
- Teachers can publish generated assessments to enrolled students. Student attempts sync back into class-owned records, update objective-level learning profiles, and surface anonymized class performance summaries for future adaptive planning.
- The teacher assessment workspace now has two distinct tools: the AI Session Quiz Assembler for current/implemented lesson quizzes and the Summative Exam Builder for completed-unit exams.
- Session quizzes use `/api/teacher/assessments/brainstorm` for teacher-AI topic ideation and `/api/teacher/assessments/generate-quiz` for Gemini generation from implemented session context only.
- Visible branding and package metadata use Hebbian. The internal `.hoopoe-data` directory name remains temporarily for local-data compatibility and must not appear in the UI.
- The curriculum store is MySQL-aware through `mysql2`: when `DATABASE_URL` is a MySQL connection string, class records read/write through MySQL while the local JSON files remain a compatibility backup for existing records and uploaded PDFs. The earlier SQLite/Pandas telemetry file remains legacy migration context.
- Hebbian now has an admin-only activity and performance reporting layer. Important teacher/student/admin operations are written to local `.hebbian-logs/activity-events.jsonl` and, when MySQL is configured, to `user_activity_logs`; `/api/admin/report` builds the platform-wide admin report.
- Local development availability is maintained by `scripts/hebbian-local-server.ps1` and the current-user Windows Scheduled Task `HebbianLocalServer`. The task starts at sign-in, runs the Next.js development server on port 3000, and restarts it after a crash; watchdog logs live under `.hebbian-watchdog` so `next build` can safely clean `.next`.
- The platform-wide shared design layer now follows the read-only `RESOURCE DESIGN` visual system: warm `#EDE8DF` canvas, girih background pattern, white cards with `#E8E1D4` borders, `#16161D` ink panels, `#D81A3E` primary actions, `#4E8C1E` learning states, and the Resource Design line-and-node Hebbian mark.
- `doc/DESIGN_RESOURCES.md` has been restored as a local immutable registry of Resource Design-derived tokens and snippets. Future UI work must check it before editing app surfaces.
- The `/` home route now directly implements the `RESOURCE DESIGN/Hebbian Home.dc.html` composition in Next.js: Resource Design nav, girih backdrop, neural hero map, role-entry cards, dark neural principle band, and footer. Do not reintroduce the older oversized image hero on the home page.
- The `/login` route now implements the sourced `RESOURCE DESIGN/Hebbian Login.dc.html` composition in Next.js: RTL split screen, dark neural brand panel, role selector, credential fields, class-code student shortcut, and role-aware entry button.
- Home page primary entry points labeled like `ورود به هبیان` and `شروع با هبیان` must route to `/login` before sending users to teacher, student, or admin dashboards.

- The `/teacher/dashboard` route now owns the full Resource Design teacher journey surface directly. It uses the sourced Teacher Journey structure: sticky teacher topbar, right sidebar, Overview, My Classes, Create Class, Smart Lesson Design, Assignments/Assessment, Students, and Reports views. Do not wrap it in a generic dashboard shell or reintroduce the older teacher mission-control wrapper.

## Teacher Assessment State Contract

- **React class configuration:** `ClassForm.assessmentPreferences` contains `includeEmbedded`, `format`, and `durationMinutes`. Updating it must not clear `generatedClasses`.
- **React exam builder:** `selectedUnits`, `skills`, `durationMinutes`, `difficulty`, and `questionCounts` remain local to each rendered class assessment workspace. A generated package updates that class's `assessmentHistory` and `assessmentCoach` only.
- **Review bridge payload:** `startNextWithSpacedReview` is submitted with the session review. The server derives and persists `spacedReviewDurationMinutes`; clients never choose or override the adaptive 10/15-minute value.
- **Persistent class fields:** `assessmentPreferences` stores the class defaults and `assessmentHistory` stores scheduled generated packages plus covered session numbers. Legacy records normalize to disabled `QUICK_QUIZ` and 10 minutes without rewriting the file during reads.
- **Generated assessment fields:** Existing records normalize to `assessmentKind: "SUMMATIVE"`. Session quizzes store `assessmentKind: "SESSION_QUIZ"`, `sourceSessionNumbers`, `teacherStrategy`, `topicFocus`, `deliveryMode`, and `questionStyleNotes`.
- **Generated session fields:** Every activity includes `activityType` and `timelineSummary`. Every current session includes `assessmentDecision` with `placement`, `format`, `durationMinutes`, and `rationale`.
- **Timing invariants:** All activities must fit the session. Embedded checkpoint minutes or dedicated assessment minutes must equal the teacher-selected budget exactly. A requested spaced review must be the first activity with the server-derived exact duration.
- **Quiz assembler invariant:** Session quizzes may use only the implemented/current session context plus anonymized class performance. They must not assess locked future sessions or untouched textbook material.

## Activity And Performance Reporting Contract

- **Local audit file:** `.hebbian-logs/activity-events.jsonl` is generated locally and ignored by Git. It must not be committed.
- **MySQL audit table:** `user_activity_logs` mirrors the same event shape when `DATABASE_URL` points to MySQL.
- **Tracked events:** Admin login/logout, class creation, student enrollment, AI roadmap generation, adaptive next-session generation, session reviews, course completion, assignment publication, assessment attempts, summative assessment generation, and student status changes are reportable events.
- **Admin report API:** `GET /api/admin/report` returns platform-wide totals, class performance summaries, weak objectives, and recent events. It requires a valid admin session cookie.
- **Privacy rule:** Student names and raw operational events stay in local/project-owned persistence. Gemini prompts should use anonymized aggregate class performance, not individual identities.
- **Dashboard rule:** The log/performance report belongs in `/admin/dashboard`, not in the teacher dashboard.
- **Admin auth rule:** `/admin/login` uses a signed HTTP-only local MVP session. Admin credentials must be kept in environment variables for production and must not be written into documentation.

## Dynamic Memory Log

- **2026-06-20:** The platform name changed from **Hoopoe** to **Hebbian**, based on Hebbian Learning theory and the platform's neuroscience approach.
- **2026-06-20:** The learner experience must visualize learning progress through neurons forming or strengthening connections after meaningful completed learning steps.
- **2026-06-20:** `/doc/AGENTS.md` is the persistent memory and guardrail file. It must be read before work and updated after work when new durable constraints or decisions appear.
- **2026-06-20:** `/doc/DESIGN_RESOURCES.md` is the immutable design asset registry. Registered code assets must be reused verbatim.
- **2026-06-20:** Local page rendering must not depend on live access to Google Fonts. Use a self-hosted font asset when registered, with the Persian-safe fallback stack available when the asset cannot load.
- **2026-06-20:** The approved visual direction combines NASA-like precision, MIT-like scientific clarity, and premium neuroscience learning interfaces without becoming childish or decorative.
- **2026-06-20:** The supplied two-connected-neuron image is the canonical Hebbian logo asset at `public/brand/hebbian-logo.jpg`.
- **2026-06-20:** The active palette, typography stacks, logo checksum, neural SVG, and synaptic motion behavior are registered in `doc/DESIGN_RESOURCES.md` and must be reused verbatim.
- **2026-06-20:** Hebbian has one product frontend: the Next.js app served on port 3000. `/teacher/dashboard` is the authoritative teacher surface.
- **2026-06-20:** The public methodology source grounds Phase 1 pedagogy in meaningful CLT interaction, contextualized form, class-sensitive method integration, active learning, case work, active recall, spaced repetition, Socratic questioning, peer teaching, mind mapping, reflection, rapport, and feedback. NLP/VAK claims must retain the source's own empirical caveat and must never be presented as established neuroscience.
- **2026-06-20:** Gemini activity output must use a zero-based uploaded-PDF index and a one-based physical PDF page reference. The model must never invent page references and must emit `0` when a source page cannot be verified.
- **2026-06-20:** Textbook page previews are rendered only from the requesting class's stored upload directory. Rendering failures are non-fatal and must preserve lesson readability with an explicit placeholder.
- **2026-06-20:** The teacher lesson-reading surface uses off-white `#f9fafb`, white activity cards, charcoal `#1f2937`, restrained borders, and soft shadows while the surrounding Hebbian mission-control shell remains dark.
- **2026-06-21:** Assessment configuration is class-specific and persists independently. React and server-persisted records replace all legacy `st.session_state` expectations.
- **2026-06-21:** Formative checkpoints must be distributed through the session and use the exact total teacher-selected budget. Summative generation is grounded only in implemented plans for manually selected completed units.
- **2026-06-21:** The Cognitive Coach threshold is two reviewed-and-completed concept sessions in the same unit since the last scheduled summative assessment covering those sessions.
- **2026-06-21:** The session overview timeline is registered as `component-session-overview-timeline-v1` and must continue to derive its nodes from the canonical ordered activity array.
- **2026-06-21:** `component-session-overview-timeline-v2` supersedes v1. Timeline steps open native modal dialogs with blurred backdrops, complete activity roles, and the secure textbook-page preview; modal dismissal must restore trigger focus.
- **2026-06-21:** `component-session-overview-timeline-v3` supersedes v2 positioning. Activity dialogs use fixed physical viewport centering (`50%` plus negative translation) so Persian RTL context cannot push them toward the right edge.
- **2026-06-22:** The canonical local development launcher is `scripts/hebbian-local-server.ps1`, registered as the current-user Windows Scheduled Task `HebbianLocalServer`. It keeps `/teacher/dashboard` available on port 3000 while the user is signed in and restarts the Next.js child process after failure.
- **2026-06-25:** Hebbian's business positioning is a hybrid education platform for Iran that connects AI, teachers, and students to optimize learning, teaching, and assessment as one adaptive feedback loop.
- **2026-06-25:** Teacher-student sync uses live-class self-enrollment: teachers share a class/unit join code, students enter their own name and the code, and the teacher roster fills automatically. Teachers should not manually create every student profile for large classes.
- **2026-06-25:** The class join code is a first-class teacher-created class identity. It must appear before class planning details in teacher onboarding, be editable by the teacher, and be validated for uniqueness before Gemini generation begins.
- **2026-06-25:** Student names and attempts remain class-scoped local records. Gemini receives only anonymized aggregate class performance summaries, never individual student names.
- **2026-06-25:** Watchdog logs moved from `.next/watchdog` to `.hebbian-watchdog` after `next build` failed on a locked `.next` log file.
- **2026-06-25:** A local SQLite database file `hebbian.db` is generated by `hebbian_database.py`. It defines Users, Classes, Class_Roster, and Cognitive_Telemetry; Pandas extraction via `get_student_learning_curve(student_id)` is the planned bridge to future forgetting-curve/LSTM-style time-series modeling.
- **2026-06-25:** The Next.js teacher dashboard now uses a strict React view router: welcome gate, teacher class hub, selected class workspace, and student waiting handoff. Lesson-plan, methodology, PDF, assessment, and analytics engines render only inside an active class workspace.
- **2026-06-25:** Retired Python frontend entrypoints were deleted. Do not restore or launch a second local frontend for Hebbian.
- **2026-06-25:** Role choice belongs on the home page, not inside `/teacher/dashboard`. The teacher dashboard is teacher-only and must not show "I am a teacher / I am a student" style routing controls.
- **2026-06-25:** If a teacher selects school/institute affiliation, the teacher class identity flow must require and persist the school or institute name before creating a class.
- **2026-06-25:** Student enrollment is a two-step flow: first validate the teacher/class code, then ask for student name, age, and English-learning goal before creating the profile.
- **2026-06-25:** After enrollment, `/student/dashboard` must show current-session material split into Live Class and Homework areas before the assignment queue. Live Class is for in-session content/checks; Homework is for practice between live sessions.
- **2026-06-25:** Teacher class identity creation must not use a native HTML GET form. It uses controlled React state plus an explicit button action so teacher/class values never appear in the dashboard URL and class saving goes through `/api/teacher/classes`.
- **2026-06-26:** Vazirmatn is now loaded from local `@fontsource/vazirmatn` package files in `app/layout.tsx`; do not reintroduce Google Fonts as a runtime dependency.
- **2026-06-26:** MySQL is the requested relational database target. `DATABASE_URL` must be a MySQL URL for MySQL persistence, `npm.cmd run db:mysql:init` creates the schema, and the class store uses MySQL when configured with JSON fallback for local compatibility.
- **2026-06-26:** The user requested a log/report for all engaged user operations and performance. Hebbian records teacher/student/admin activity events locally and optionally in MySQL, then summarizes them in the admin dashboard through an admin-only activity/performance report.
- **2026-06-26:** The user requested admin access and asked to move the log report out of the teacher dashboard. Hebbian now has `/admin/login` and `/admin/dashboard`; the report is admin-only and the old public report endpoint is disabled.
- **2026-06-27:** The assessment phase now includes a teacher-facing AI Quiz Assembler. It brainstorms assessable topics from the implemented session, lets the teacher set quiz strategy and question style, generates English session quizzes, and publishes them through the existing assignment flow as Live Class or Homework.
- **2026-06-27:** The user declared `RESOURCE DESIGN` as the design source of truth. The folder must not be changed, and new CSS must not be invented independently; styling must follow the Resource Design materials or registered design resources.
- **2026-06-27:** The Next.js shared CSS and brand component were migrated to the Resource Design visual language. App styling now uses Resource Design-derived tokens and the Resource Design line-and-node mark; `RESOURCE DESIGN` remained untouched.
- **2026-06-28:** The user rejected a token-only design pass as incomplete. The home page was rebuilt structurally from the Resource Design home document, not merely recolored.
- **2026-06-30:** The sourced login page must be adopted as-is from Resource Design. The home `شروع با هبیان` / `ورود به هبیان` entry now opens `/login`, where users choose student, teacher, or manager before reaching the relevant dashboard.
- **2026-06-30:** The teacher journey screens are now canonical: overview, class list, class creation, smart lesson design, assessment/practice, students, and reports must follow `RESOURCE DESIGN/Hebbian Teacher Journey.dc.html` rather than a generic portal layout. Class join code creation remains a first-class teacher flow on the Create Class screen.
