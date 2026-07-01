export const TEACHER_SUBJECTS = [
  "English (ESL/TEFL)",
  "Mathematics",
  "Science",
] as const;

export type TeacherSubject = (typeof TEACHER_SUBJECTS)[number];

export const ACTIVE_TEACHER_SUBJECT: TeacherSubject = "English (ESL/TEFL)";

export const SUBJECT_COMING_SOON_MESSAGE =
  "🚀 Subject Coming Soon! Our AI models are currently hyper-calibrated for English/TEFL ecosystems. Math and Science modules are arriving in our next major update.";

export type TeacherMethodologyId =
  | "FIVE_E"
  | "CONSTRUCTIVISM"
  | "CLT"
  | "SMART_HYBRID";

export type TeacherMethodology = {
  id: TeacherMethodologyId;
  label: string;
  descriptionFa: string;
  sourceGrounding: string;
  requiredPhases: string[];
  promptContract: string;
};

export const TEACHER_METHODOLOGIES: TeacherMethodology[] = [
  {
    id: "FIVE_E",
    label: "The 5E Model (Engage, Explore, Explain, Elaborate, Evaluate)",
    descriptionFa:
      "یک توالی پنج‌مرحله‌ای روشن؛ با درگیرسازی، کاوش فعال، توضیح هدفمند، انتقال و ارزیابی.",
    sourceGrounding:
      "ترکیب ساختار 5E با تأکید سند بر یادگیری فعال، تعامل معنادار، بازیابی فعال، بازتاب و بازخورد.",
    requiredPhases: ["Engage", "Explore", "Explain", "Elaborate", "Evaluate"],
    promptContract: `
Use the 5E sequence strictly. Return exactly five ordered core phase activities and five
matching core timing blocks named Engage, Explore, Explain, Elaborate, and Evaluate. When
the teacher requests embedded assessment, additional Formative Checkpoint activities may
be inserted between core phases without renaming, merging, or reordering the five phases. Engage builds
rapport, activates prior knowledge, and establishes a positive low-anxiety state.
Explore uses active, collaborative, real-world language work before formal explanation.
Explain connects learner discoveries to concise contextualized language form and meaning.
Elaborate transfers learning through communication, peer teaching, a case, or a new
scenario. Evaluate uses observable success criteria, low-stakes active recall, learner
reflection, and actionable feedback. Do not add, remove, merge, or rename the five core phases.
`.trim(),
  },
  {
    id: "CONSTRUCTIVISM",
    label: "Constructivism (روش ساخت‌گرایی)",
    descriptionFa:
      "دانش‌آموز با مسئله، گفت‌وگو، همکاری و بازتاب، معنا را فعالانه می‌سازد؛ معلم تسهیل‌گر است.",
    sourceGrounding:
      "برگرفته از روش مطالعه موردی، پرسشگری سقراطی، یادگیری مشارکتی، تدریس همتا، نقشه ذهنی و ژورنال بازتابی سند.",
    requiredPhases: [
      "Prior Knowledge",
      "Inquiry Challenge",
      "Collaborative Construction",
      "Reflection and Transfer",
    ],
    promptContract: `
Use a constructivist lesson architecture. Start by eliciting prior knowledge and learner
beliefs. Present an authentic, open-ended inquiry challenge rather than front-loading the
answer. Use Socratic questions, collaborative problem solving, peer teaching, and optional
mind mapping so learners construct and explain meaning. The teacher facilitates, observes,
and scaffolds instead of dominating talk. End with individual reflection, evidence of
understanding, and transfer to a new communicative context. Activities must follow the
ordered phases Prior Knowledge, Inquiry Challenge, Collaborative Construction, and
Reflection and Transfer.
`.trim(),
  },
  {
    id: "CLT",
    label: "CLT (Communicative Language Teaching)",
    descriptionFa:
      "تعامل معنادار هم ابزار یادگیری است و هم هدف؛ فرم و دستور در بافت ارتباطی آموزش داده می‌شود.",
    sourceGrounding:
      "مستقیماً از بخش CLT سند: ارتباط معنادار، کار دونفره یا گروهی، فرم در بافت و مداخله محدود هنگام اجرا.",
    requiredPhases: [
      "Communicative Goal",
      "Meaning-Focused Interaction",
      "Focus on Form",
      "Communicative Performance",
      "Reflection and Feedback",
    ],
    promptContract: `
Use Communicative Language Teaching. Interaction must be both the means and the end of
learning. Establish a practical communicative outcome, then maximize pair or group use of
English through an information gap, role-play, game, problem, or authentic scenario.
Teach grammar and vocabulary as resources for conveying intended meaning in situational
context, using inductive or deductive support according to learner need. During fluency
work, minimize interruption and correction; follow it with focused feedback and a second
chance to perform. Use the ordered phases Communicative Goal, Meaning-Focused Interaction,
Focus on Form, Communicative Performance, and Reflection and Feedback.
`.trim(),
  },
  {
    id: "SMART_HYBRID",
    label: "Smart Hybrid Mode (Let the AI decide based on the topic)",
    descriptionFa:
      "هوش مصنوعی با توجه به سطح، تعداد زبان‌آموزان، هدف، موضوع و زمان، روش اصلی و تکنیک‌های پشتیبان را انتخاب می‌کند.",
    sourceGrounding:
      "مطابق جمع‌بندی سند: روش مناسب باید با نوع، سطح و تعداد دانش‌آموزان، محتوای درس و هدف جلسه تطبیق یابد و می‌تواند ترکیبی باشد.",
    requiredPhases: [],
    promptContract: `
Choose one primary architecture for this specific class and topic: 5E, constructivist
inquiry, or CLT. State the chosen architecture in the first teacher instruction and keep
the activity sequence faithful to it. Add only the supporting techniques that solve a
clear classroom need: TPR for beginner comprehension and lower anxiety; active recall for
retrieval; spaced review for retention; case work or Socratic questions for reasoning;
peer teaching, mind mapping, or reflection for construction and metacognition. Base the
choice on proficiency, class size, topic, session duration, and intended outcome. Do not
create an unfocused mixture of methods.
`.trim(),
  },
];

export const DEFAULT_TEACHER_METHODOLOGY_ID: TeacherMethodologyId = "SMART_HYBRID";

export function isTeacherSubject(value: string): value is TeacherSubject {
  return TEACHER_SUBJECTS.some((subject) => subject === value);
}

export function isTeacherMethodologyId(
  value: string,
): value is TeacherMethodologyId {
  return TEACHER_METHODOLOGIES.some((methodology) => methodology.id === value);
}

export function getTeacherMethodology(id: string) {
  return (
    TEACHER_METHODOLOGIES.find((methodology) => methodology.id === id) ??
    TEACHER_METHODOLOGIES.find(
      (methodology) => methodology.id === DEFAULT_TEACHER_METHODOLOGY_ID,
    )!
  );
}

export function buildMethodologyPrompt(id: string) {
  const methodology = getTeacherMethodology(id);
  const phaseRule = methodology.requiredPhases.length
    ? `Required ordered phase headers: ${methodology.requiredPhases.join(" -> ")}.`
    : "Choose and name one coherent primary lesson architecture before selecting supporting techniques.";

  return `
Selected methodology: ${methodology.label}
Source-grounded rationale: ${methodology.sourceGrounding}
${phaseRule}
Operational contract:
${methodology.promptContract}

Evidence guardrail: the source document notes that Neuro-Linguistic Programming (NLP)
has been criticized for weak empirical support. You may use ordinary classroom practices
also discussed there, such as rapport, visualization, pacing, multimodal materials, or
positive feedback, only as optional teaching supports. Never present NLP, VAK learning
styles, or "brain training" claims as established neuroscience, never diagnose sensory
learner types, and never claim a technique guarantees learning.
`.trim();
}
