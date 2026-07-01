"use client";

import { useState } from "react";

type AnswerState = "idle" | "correct" | "wrong";

const answers = [
  { id: "dendrite", label: "Dendrite" },
  { id: "axon", label: "Axon" },
  { id: "nucleus", label: "Nucleus" },
];

export function NeuralConnection() {
  const [answer, setAnswer] = useState<AnswerState>("idle");
  const [selected, setSelected] = useState("");

  function chooseAnswer(id: string) {
    setSelected(id);
    setAnswer(id === "axon" ? "correct" : "wrong");
  }

  function reset() {
    setSelected("");
    setAnswer("idle");
  }

  return (
    <section className="neural-exercise" data-answer={answer}>
      <div className="neural-exercise__visual" aria-live="polite">
        <svg viewBox="0 0 520 280" role="img" aria-label="دو نورون و اتصال سیناپسی میان آن‌ها">
          <g className="neuron neuron--source">
            <path d="M115 137 68 100M113 137 60 141M114 140 76 186M133 119 116 72M138 161 130 210" />
            <circle cx="126" cy="140" r="28" />
            <circle className="neuron__core" cx="126" cy="140" r="9" />
          </g>

          <g className="neuron neuron--target">
            <path d="M405 137 452 100M407 137 460 141M406 140 444 186M387 119 404 72M382 161 390 210" />
            <circle cx="394" cy="140" r="28" />
            <circle className="neuron__core" cx="394" cy="140" r="9" />
          </g>

          <path className="synapse synapse--base" d="M154 140 C220 140 300 140 366 140" />
          <path className="synapse synapse--active" d="M154 140 C220 140 300 140 366 140" />
          <circle className="synapse__signal" cx="154" cy="140" r="6" />
          <g className="synapse__spark">
            <path d="M256 113 245 136 259 139 249 166 277 132 263 130 272 113Z" />
          </g>
        </svg>

        <p className="neural-exercise__status">
          {answer === "correct"
            ? "✓ اتصال برقرار شد؛ مسیر یادگیری تقویت شد."
            : answer === "wrong"
              ? "تکانه به مقصد نرسید؛ یک مسیر دیگر را امتحان کن."
              : "یک پاسخ را انتخاب کن تا مسیر عصبی را آزمایش کنیم."}
        </p>
      </div>

      <div className="neural-exercise__question">
        <div className="telemetry-row" dir="ltr">
          <span>SCIENCE · UNIT 03</span>
          <span>Q 01 / 01</span>
        </div>
        <div className="english-content" lang="en" dir="ltr">
          <h2>Which part of a neuron carries a signal away from the cell body?</h2>
          <div className="answer-grid">
            {answers.map((item, index) => {
              const isSelected = selected === item.id;
              const isCorrect = item.id === "axon";

              return (
                <button
                  key={item.id}
                  type="button"
                  className="answer-button"
                  data-selected={isSelected}
                  data-correct={isSelected && isCorrect}
                  data-wrong={isSelected && !isCorrect}
                  onClick={() => chooseAnswer(item.id)}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
        {answer !== "idle" ? (
          <button type="button" className="reset-button" onClick={reset}>
            ↺ تلاش دوباره
          </button>
        ) : null}
      </div>
    </section>
  );
}
