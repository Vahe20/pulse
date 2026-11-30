"use client";

import type { AnswerValue } from "@pulse/shared";
import { useState } from "react";

import type { Question, Survey } from "../lib/client";
import { Card, Empty, Load, Pages, useApi } from "./ui";
import s from "./workspace.module.scss";

type Distribution = {
  sample: number;
  bins: { label: string; count: number }[];
};
type Results =
  | {
      status: "NOT_STARTED" | "WAITING_FOR_CLOSE" | "BELOW_MINIMUM";
      minimum: number;
    }
  | {
      status: "READY";
      minimum: number;
      questions: { id: string; distribution: Distribution | null }[];
    };
type Participant = {
  id: string;
  student: { name: string };
  answers: { questionId: string; value: AnswerValue }[];
};

function displayAnswer(question: Question, value: AnswerValue | undefined) {
  if (value === undefined) return "Skipped";
  if (question.kind === "RATING") return value + " / 5";
  if (question.kind === "TEXT") return String(value);
  const ids = Array.isArray(value) ? value : [value];
  return (
    question.options
      .filter((option) => ids.includes(option.id))
      .map((option) => option.label)
      .join(", ") || "Unavailable"
  );
}

function ParticipantAnswers({ survey }: { survey: Survey }) {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const { data, error } = useApi<Participant[]>(
    "surveys/" + survey.id + "/results/participants?page=" + page,
    open,
  );
  return (
    <details
      className={s.resultDisclosure}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>By participant</summary>
      <p>Open a participant to view their submitted answers.</p>
      {open && (
        <>
          {!data ? (
            <Load error={error} />
          ) : data.length ? (
            <ul className={s.participantList}>
              {data.map((participant) => {
                const answers = new Map(
                  participant.answers.map(({ questionId, value }) => [
                    questionId,
                    value,
                  ]),
                );
                return (
                  <li key={participant.id}>
                    <details>
                      <summary>{participant.student.name}</summary>
                      <dl className={s.participantAnswers}>
                        {survey.questions.map((question) => (
                          <div key={question.id}>
                            <dt>{question.prompt}</dt>
                            <dd>
                              {displayAnswer(
                                question,
                                answers.get(question.id),
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>
              {page === 1
                ? "No responses submitted yet."
                : "No more responses."}
            </Empty>
          )}
          {(page > 1 || (data?.length ?? 0) >= 25) && (
            <Pages page={page} size={data?.length ?? 0} set={setPage} />
          )}
        </>
      )}
    </details>
  );
}

export function SurveyResults({
  survey,
  showParticipants,
}: {
  survey: Survey;
  showParticipants: boolean;
}) {
  const { data, error } = useApi<Results>("surveys/" + survey.id + "/results");
  const questions = survey.questions.filter(
    (question) => question.kind !== "TEXT",
  );
  const distributions = new Map(
    data?.status === "READY"
      ? data.questions.map(({ id, distribution }) => [id, distribution])
      : [],
  );

  return (
    <div id="survey-results" className={s.resultAnchor}>
      <Card title="Results">
        <h3>By question</h3>
        {!data ? (
          <Load error={error} />
        ) : data.status === "NOT_STARTED" ? (
          <Empty>Results will be available once the survey has started.</Empty>
        ) : data.status === "WAITING_FOR_CLOSE" ? (
          <Empty>
            Distributions for anonymous surveys are available after the survey
            closes and each question has at least {data.minimum} responses.
          </Empty>
        ) : !questions.length ? (
          <Empty>This survey has no rating or choice questions.</Empty>
        ) : data.status === "BELOW_MINIMUM" ? (
          <Empty>
            Distributions require at least {data.minimum} submitted responses.
          </Empty>
        ) : (
          <div className={s.resultQuestions}>
            {questions.map((question) => {
              const distribution = distributions.get(question.id);
              return (
                <section className={s.resultQuestion} key={question.id}>
                  <h4>{question.prompt}</h4>
                  {distribution ? (
                    <>
                      <p>
                        {distribution.sample} answered
                        {question.kind === "MULTIPLE" &&
                          " · Multiple selections allowed"}
                      </p>
                      <dl className={s.distribution}>
                        {distribution.bins.map(({ label, count }) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>
                              <meter
                                min={0}
                                max={distribution.sample}
                                value={count}
                                aria-hidden="true"
                              />
                              <span>{count}</span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </>
                  ) : (
                    <p>
                      At least {data.minimum} answers to this question are
                      required.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}
        {showParticipants && !survey.anonymous && (
          <ParticipantAnswers survey={survey} />
        )}
      </Card>
    </div>
  );
}
