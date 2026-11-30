"use client";
import {
  criteria,
  questionKinds,
  SurveyInput,
  surveySchema,
} from "@pulse/shared";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Analysis, call, Survey, User } from "../lib/client";
import { SurveyResults } from "./survey-results";
import {
  Badge,
  Card,
  Confirm,
  Empty,
  Load,
  nice,
  Pages,
  useAction,
  useApi,
  useChoices,
  when,
} from "./ui";
import s from "./workspace.module.scss";
type Props = { user: User; done: (msg: string) => void };
const manage = (u: User) => ["SYSTEM_ADMIN", "EDU_LEAD"].includes(u.role);
const blankQuestion = (): SurveyInput["questions"][number] => ({
  kind: "RATING",
  prompt: criteria.practice,
  criterion: "practice",
  category: "Practice",
  options: [],
  required: true,
});
function Builder({ survey, done }: { survey?: Survey; done: Props["done"] }) {
  const router = useRouter();
  const groups = useChoices("groups"),
    lecturers = useChoices("lecturers");
  const [questions, set] = useState<SurveyInput["questions"]>(
    () =>
      survey?.questions.map((q) => ({
        ...q,
        criterion: q.criterion as keyof typeof criteria | null,
        options: q.options.map((o) => o.label),
      })) ?? [blankQuestion()],
  );
  const a = useAction();
  const update = (i: number, part: Partial<SurveyInput["questions"][number]>) =>
    set((prev) => prev.map((q, k) => (i === k ? { ...q, ...part } : q)));
  const move = (i: number, j: number) => {
    const next = [...questions];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };
  const local = (v: string | number) => {
    const d = new Date(v);
    return new Date(+d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  };
  return (
    <>
      <h1>{survey ? "Edit survey" : "Create survey"}</h1>
      <form
        className={s.form}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          void a.run(async () => {
            const body = surveySchema.parse({
              title: f.get("title"),
              description: f.get("description"),
              groupIds: f.getAll("group"),
              lecturerId: f.get("lecturer"),
              startAt: new Date(String(f.get("start"))).toISOString(),
              endAt: new Date(String(f.get("end"))).toISOString(),
              minimum: Number(f.get("min")),
              reminderHours: Number(f.get("interval")),
              maxReminders: Number(f.get("max")),
              anonymous: f.has("anonymous"),
              questions,
            });
            const r = await call<{ id: string }>(
              "surveys" + (survey ? "/" + survey.id : ""),
              survey ? "PUT" : "POST",
              body,
            );
            done("Survey draft saved");
            router.push("/surveys/" + r.id);
          });
        }}
      >
        <Card title="Survey details">
          <label>
            Title
            <input
              name="title"
              defaultValue={survey?.title}
              required
              maxLength={180}
            />
          </label>
          <label>
            Description
            <textarea name="description" defaultValue={survey?.description} />
          </label>
          <fieldset>
            <legend>Target groups</legend>
            {groups.data?.map((g) => (
              <label key={g.id}>
                <span>
                  <input
                    name="group"
                    type="checkbox"
                    value={g.id}
                    defaultChecked={survey?.targets.some(
                      (t) => t.groupId === g.id,
                    )}
                  />{" "}
                  {g.name}
                </span>
              </label>
            ))}
            {groups.error && <Load error={groups.error} />}
          </fieldset>
          <label>
            Lecturer
            <select
              required
              name="lecturer"
              defaultValue={survey?.lecturerId ?? ""}
            >
              <option value="">Select lecturer</option>
              {lecturers.data?.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.user?.name}
                </option>
              ))}
            </select>
          </label>
          <div className={s.grid}>
            <label>
              Start
              <input
                required
                type="datetime-local"
                name="start"
                defaultValue={local(survey?.startAt ?? Date.now())}
              />
            </label>
            <label>
              End
              <input
                required
                type="datetime-local"
                name="end"
                defaultValue={local(survey?.endAt ?? Date.now() + 604800000)}
              />
            </label>
          </div>
          <div className={s.filters}>
            {[
              ["Minimum responses", "min", survey?.minimum ?? 5, 3],
              [
                "Reminder interval (hours)",
                "interval",
                survey?.reminderHours ?? 48,
                1,
              ],
              ["Maximum reminders", "max", survey?.maxReminders ?? 2, 0],
            ].map(([label, key, v, min]) => (
              <label key={key}>
                {label}
                <input
                  required
                  type="number"
                  name={String(key)}
                  min={min}
                  defaultValue={v}
                />
              </label>
            ))}
          </div>
          <label>
            <span>
              <input
                name="anonymous"
                type="checkbox"
                defaultChecked={survey?.anonymous ?? true}
              />{" "}
              Anonymous survey
            </span>
          </label>
        </Card>
        <Card title="Questions">
          {questions.map((q, i) => (
            <fieldset key={i}>
              <legend>Question {i + 1}</legend>
              <div className={s.filters}>
                <label>
                  Type
                  <select
                    value={q.kind}
                    onChange={(e) =>
                      update(i, {
                        kind: e.target.value as typeof q.kind,
                        criterion: null,
                        options: [],
                      })
                    }
                  >
                    {questionKinds.map((k) => (
                      <option key={k} value={k}>
                        {nice(k)}
                      </option>
                    ))}
                  </select>
                </label>
                {q.kind === "RATING" && (
                  <label>
                    Comparison criterion
                    <select
                      value={q.criterion ?? ""}
                      onChange={(e) => {
                        const key = e.target.value as keyof typeof criteria;
                        update(
                          i,
                          key
                            ? {
                                criterion: key,
                                prompt: criteria[key],
                                category: nice(key),
                              }
                            : { criterion: null },
                        );
                      }}
                    >
                      <option value="">Custom question</option>
                      {Object.entries(criteria).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <label>
                Question text
                <input
                  required
                  value={q.prompt}
                  readOnly={!!q.criterion}
                  onChange={(e) => update(i, { prompt: e.target.value })}
                />
              </label>
              <label>
                Category
                <input
                  required
                  value={q.category}
                  onChange={(e) => update(i, { category: e.target.value })}
                />
              </label>
              {["SINGLE", "MULTIPLE"].includes(q.kind) && (
                <label>
                  Choices (one per line)
                  <textarea
                    required
                    value={q.options.join("\n")}
                    onChange={(e) =>
                      update(i, { options: e.target.value.split("\n") })
                    }
                  />
                </label>
              )}
              <label>
                <span>
                  <input
                    type="checkbox"
                    checked={q.required}
                    onChange={(e) => update(i, { required: e.target.checked })}
                  />{" "}
                  Required
                </span>
              </label>
              <div className={s.actions}>
                <button
                  type="button"
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  Move up
                </button>
                <button
                  type="button"
                  disabled={i === questions.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  Move down
                </button>
                <button
                  type="button"
                  disabled={questions.length === 1}
                  onClick={() => set(questions.filter((_, k) => k !== i))}
                >
                  Remove
                </button>
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            onClick={() =>
              set([
                ...questions,
                {
                  ...blankQuestion(),
                  kind: "TEXT",
                  criterion: null,
                  prompt: "",
                  category: "Feedback",
                },
              ])
            }
          >
            Add question
          </button>
        </Card>
        <p role="alert">{a.error}</p>
        <button className={s.primary} disabled={a.busy}>
          Save draft
        </button>
      </form>
    </>
  );
}
function StudentForm({
  survey,
  done,
}: {
  survey: Survey;
  done: Props["done"];
}) {
  const a = useAction();
  if (survey.invitations?.[0]?.completed)
    return (
      <Card title="Feedback submitted">
        <p>Thank you for sharing your experience.</p>
      </Card>
    );
  if (survey.status !== "ACTIVE") return <Empty>This survey is closed.</Empty>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const answers: Record<string, unknown> = {};
        for (const q of survey.questions) {
          const value = f.get(q.id);
          if (!value) continue;
          answers[q.id] =
            q.kind === "MULTIPLE"
              ? f.getAll(q.id)
              : q.kind === "RATING"
                ? Number(value)
                : value;
        }
        void a.run(async () => {
          await call("surveys/" + survey.id + "/responses", "POST", {
            answers,
          });
          done("Feedback submitted");
        });
      }}
    >
      {survey.questions.map((q) => (
        <fieldset key={q.id}>
          <legend>
            {q.prompt}
            {q.required ? " *" : ""}
          </legend>
          {q.kind === "TEXT" ? (
            <textarea
              aria-label={q.prompt}
              name={q.id}
              required={q.required}
              maxLength={4000}
            />
          ) : (
            <div className={s.rating}>
              {(q.kind === "RATING"
                ? [1, 2, 3, 4, 5].map((n) => ({
                    id: String(n),
                    label: String(n),
                  }))
                : q.options
              ).map((o) => (
                <label key={o.id}>
                  <input
                    type={q.kind === "MULTIPLE" ? "checkbox" : "radio"}
                    required={q.required && q.kind !== "MULTIPLE"}
                    name={q.id}
                    value={o.id}
                  />
                  {o.label}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      ))}
      <p role="alert">{a.error}</p>
      <button className={s.primary} disabled={a.busy}>
        Submit feedback
      </button>
    </form>
  );
}
function Review({ survey, user, done }: { survey: Survey } & Props) {
  const q = useApi<Analysis | null>("surveys/" + survey.id + "/analysis");
  const a = useAction();
  const data = q.data;
  const editable = manage(user) && data?.status === "REVIEW";
  const pending = data?.status === "QUEUED" || data?.status === "PROCESSING";
  const failed = data?.status === "FAILED";
  const waitingForClose =
    survey.anonymous && !["CLOSED", "ARCHIVED"].includes(survey.status);
  const remaining = survey.minimum - (survey._count?.responses ?? 0);

  return (
    <>
      <Card title={editable ? "Analysis status" : "Analysis summary"}>
        {data && (
          <div className={s.tags}>
            <Badge value={data.status} />
            <Badge value={data.source} />
          </div>
        )}
        {q.isLoading ? (
          <Load />
        ) : q.error ? (
          <Load error={q.error} />
        ) : pending ? (
          <>
            <p>Refresh the status to see when the analysis is ready.</p>
            <button onClick={() => q.refetch()}>
              Refresh processing status
            </button>
          </>
        ) : failed ? (
          <Empty>The analysis could not be completed.</Empty>
        ) : editable ? (
          <p>Check the summary and themes before publishing your findings.</p>
        ) : (
          <p>
            {data?.summary ||
              (data
                ? "No summary is available."
                : "No analysis is available yet.")}
          </p>
        )}
        {manage(user) && !q.isLoading && !q.error && !pending && (
          <div className={s.analysisControl}>
            {(waitingForClose || remaining > 0) && (
              <p id="analysis-availability">
                {waitingForClose &&
                  "This anonymous survey must close before analysis can run."}
                {waitingForClose && remaining > 0 && " "}
                {remaining > 0 &&
                  `Collect ${remaining} more ${remaining === 1 ? "response" : "responses"} to reach the minimum sample of ${survey.minimum}.`}
              </p>
            )}
            <button
              className={!data ? s.primary : undefined}
              aria-describedby={
                waitingForClose || remaining > 0
                  ? "analysis-availability"
                  : undefined
              }
              disabled={a.busy || waitingForClose || remaining > 0}
              onClick={() =>
                a.run(async () => {
                  await call("surveys/" + survey.id + "/analysis", "POST", {});
                  done("Analysis queued");
                })
              }
            >
              {failed
                ? "Retry analysis"
                : data
                  ? "Run analysis again"
                  : "Run analysis"}
            </button>
          </div>
        )}
      </Card>
      {data && !q.error && !pending && !failed && (
        <form
          key={data.id + data.status}
          onSubmit={(e) => {
            e.preventDefault();
            if (!editable) return;
            const f = new FormData(e.currentTarget);
            const publish =
              (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                "value",
              ) === "publish";
            void a.run(async () => {
              await call("analyses/" + data.id, "PUT", {
                publish,
                summary: f.get("summary"),
                themes: data.themes.map((t) => ({
                  id: t.id,
                  title: f.get(t.id),
                  sentiment: f.get(t.id + "-sentiment"),
                })),
              });
              done("Analysis saved");
            });
          }}
        >
          {editable && (
            <Card title="Review summary">
              <label>
                Summary
                <textarea
                  name="summary"
                  defaultValue={data.summary ?? ""}
                  required
                />
              </label>
            </Card>
          )}
          <Card title="Feedback themes">
            {!data.themes.length && <Empty>No themes were identified.</Empty>}
            <div className={s.themeList}>
              {data.themes.map((t) => (
                <article className={s.themeCard} key={t.id}>
                  {editable ? (
                    <div className={s.themeFields}>
                      <label>
                        Theme title
                        <input required name={t.id} defaultValue={t.title} />
                      </label>
                      <label>
                        Sentiment
                        <select
                          name={t.id + "-sentiment"}
                          defaultValue={t.sentiment}
                        >
                          {["POSITIVE", "NEUTRAL", "NEGATIVE"].map((v) => (
                            <option key={v} value={v}>
                              {nice(v)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  ) : (
                    <div className={s.themeHeading}>
                      <h3>{t.title}</h3>
                      <Badge value={t.sentiment} />
                    </div>
                  )}
                  <p className={s.themeMeta}>
                    {t.mentions} {t.mentions === 1 ? "mention" : "mentions"}
                    {t.confidence !== null &&
                      t.confidence < 0.7 &&
                      " · Low model confidence"}
                  </p>
                  <p>{t.description}</p>
                  {t.suggestedAction && (
                    <div className={s.suggestedAction}>
                      <strong>Suggested action</strong>
                      <p>{t.suggestedAction}</p>
                    </div>
                  )}
                  {data.status === "PUBLISHED" && user.role !== "LECTURER" && (
                    <Link
                      href={
                        "/issues/new?survey=" + survey.id + "&theme=" + t.id
                      }
                    >
                      Create issue from theme
                    </Link>
                  )}
                </article>
              ))}
            </div>
          </Card>
          {editable && (
            <div className={s.actions}>
              <button value="save" disabled={a.busy}>
                Save review
              </button>
              <button className={s.primary} value="publish" disabled={a.busy}>
                Publish analysis
              </button>
            </div>
          )}
        </form>
      )}
      {a.error && <p role="alert">{a.error}</p>}
    </>
  );
}
function Invitations({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { data, error } = useApi<
    {
      id: string;
      student: { name: string };
      completed: boolean;
      notifications: { sequence: number; status: string }[];
    }[]
  >(
    "surveys/" +
      id +
      "/invitations?page=" +
      page +
      "&search=" +
      encodeURIComponent(search),
  );
  return (
    <Card title="Invitations">
      <label>
        Find student
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </label>
      {!data ? (
        <Load error={error} />
      ) : data.length ? (
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Response</th>
              <th>Latest email</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const latest = row.notifications[0];
              return (
                <tr key={row.id}>
                  <td>{row.student.name}</td>
                  <td>{row.completed ? "Submitted" : "Awaiting response"}</td>
                  <td>
                    {latest
                      ? (latest.sequence
                          ? "Reminder " + latest.sequence
                          : "Invitation") +
                        " · " +
                        nice(latest.status)
                      : "Pending"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      ) : (
        <Empty>No invitations match.</Empty>
      )}
      <Pages page={page} size={data?.length ?? 0} set={setPage} />
    </Card>
  );
}
function Detail({
  id,
  view,
  user,
  done,
}: { id: string; view: string } & Props) {
  const q = useApi<Survey>("surveys/" + id);
  const [edit, setEdit] = useState(false);
  const a = useAction();
  const survey = q.data;
  if (!survey) return <Load error={q.error} />;
  if (edit && manage(user) && survey.status === "DRAFT")
    return (
      <Builder
        survey={survey}
        done={(m) => {
          setEdit(false);
          done(m);
        }}
      />
    );
  const student = user.role === "STUDENT";
  const analysis = view === "analysis";
  const counts = survey._count;
  const rate = counts?.invitations
    ? Math.round((counts.responses / counts.invitations) * 100)
    : 0;
  return (
    <>
      {!student && (
        <Link
          className={s.detailBack}
          href={analysis ? "/analysis" : "/surveys"}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {analysis ? "Back to AI analysis" : "Back to surveys"}
        </Link>
      )}
      <div className={s.heading}>
        <div>
          <h1>{survey.title}</h1>
          <p>{survey.description}</p>
        </div>
        {!analysis && <Badge value={survey.status} />}
      </div>
      {student && (
        <div className={s.actions}>
          <small>
            {survey.anonymous ? "Anonymous" : "Identified"} ·{" "}
            {when(survey.startAt)} – {when(survey.endAt)}
          </small>
        </div>
      )}
      {student ? (
        <StudentForm survey={survey} done={done} />
      ) : analysis ? (
        <>
          <div className={s.detailLinks}>
            <Link href={"/surveys/" + id}>Survey details</Link>
          </div>
          <Review survey={survey} user={user} done={done} />
        </>
      ) : (
        <>
          <div className={s.detailLinks}>
            <Link className={s.actionLink} href={"/analysis/" + id}>
              Open AI analysis
            </Link>
            <a href="#survey-results">Results</a>
            <Link href={"/overview?survey=" + id}>Survey report</Link>
          </div>
          {manage(user) && (
            <div className={s.actions}>
              {survey.status === "DRAFT" && (
                <>
                  <button onClick={() => setEdit(true)}>Edit draft</button>
                  <Confirm
                    label="Publish survey"
                    question="Schedule invitations for the selected groups?"
                    action={() =>
                      a.run(async () => {
                        await call("surveys/" + id + "/publish", "POST", {});
                        done("Survey scheduled");
                      })
                    }
                  />
                </>
              )}
              {["DRAFT", "CLOSED"].includes(survey.status) && (
                <Confirm
                  label="Archive"
                  question="Archive this survey?"
                  action={() =>
                    a.run(async () => {
                      await call("surveys/" + id + "/archive", "POST", {});
                      done("Survey archived");
                    })
                  }
                />
              )}
            </div>
          )}
          <div className={s.surveyDetailGrid}>
            <Card title="Participation">
              {counts ? (
                <>
                  <p className={s.responseTotal}>
                    <strong>{counts.responses}</strong> of {counts.invitations}{" "}
                    invited students responded
                  </p>
                  {counts.invitations > 0 && (
                    <div className={s.responseRate}>
                      <progress
                        aria-label="Survey response rate"
                        value={rate}
                        max={100}
                      />
                      <span>{rate}%</span>
                    </div>
                  )}
                </>
              ) : (
                <Empty>Participation data is unavailable.</Empty>
              )}
              <p>Minimum sample for analysis: {survey.minimum} responses</p>
            </Card>
            <Card title="Survey details">
              <dl className={s.surveyFacts}>
                <div>
                  <dt>Response privacy</dt>
                  <dd>{survey.anonymous ? "Anonymous" : "Identified"}</dd>
                </div>
                <div>
                  <dt>Opens</dt>
                  <dd>
                    <time dateTime={survey.startAt}>
                      {when(survey.startAt)}
                    </time>
                  </dd>
                </div>
                <div>
                  <dt>Closes</dt>
                  <dd>
                    <time dateTime={survey.endAt}>{when(survey.endAt)}</time>
                  </dd>
                </div>
              </dl>
            </Card>
          </div>
          <SurveyResults survey={survey} showParticipants={manage(user)} />
          {view === "surveys" &&
            manage(user) &&
            !survey.anonymous &&
            !!counts?.invitations && <Invitations id={id} />}
          <Card title={`Questions (${survey.questions.length})`}>
            {survey.questions.length ? (
              <ol className={s.questionList}>
                {survey.questions.map((q) => (
                  <li key={q.id}>
                    <strong>{q.prompt}</strong>
                    <p>
                      {nice(q.kind)} · {q.required ? "Required" : "Optional"}
                    </p>
                    {q.options.length > 0 && (
                      <ul>
                        {q.options.map((option) => (
                          <li key={option.id}>{option.label}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>No questions have been added.</Empty>
            )}
          </Card>
        </>
      )}
      <p role="alert">{a.error}</p>
    </>
  );
}
export function SurveyPage({
  id,
  view,
  user,
  done,
}: { id?: string; view: string } & Props) {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState("");
  const list = useApi<Survey[]>(
    "surveys?page=" + page + "&search=" + encodeURIComponent(search),
    !id,
  );
  if (id === "new" && manage(user)) return <Builder done={done} />;
  if (id) return <Detail id={id} view={view} user={user} done={done} />;
  return (
    <>
      <div className={s.heading}>
        <div>
          <h1>
            {view === "analysis"
              ? "AI analysis"
              : user.role === "STUDENT"
                ? "My surveys"
                : "Surveys"}
          </h1>
          <p>
            {view === "analysis"
              ? "Review feedback themes and publish findings."
              : "Manage surveys and track participation."}
          </p>
        </div>
        {view === "surveys" && manage(user) && (
          <Link className={s.actionLink} href="/surveys/new">
            Create survey
          </Link>
        )}
      </div>
      <label>
        Search surveys
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </label>
      <Card title="Survey list">
        {!list.data ? (
          <Load error={list.error} />
        ) : list.data.length ? (
          <table>
            <thead>
              <tr>
                <th>Survey</th>
                <th>Status</th>
                <th>Closes</th>
                <th>Participation</th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((v) => (
                <tr key={v.id}>
                  <td>
                    <Link href={"/" + view + "/" + v.id}>{v.title}</Link>
                  </td>
                  <td>
                    <Badge value={v.status} />
                  </td>
                  <td>{when(v.endAt)}</td>
                  <td>
                    {v._count
                      ? v._count.responses + " / " + v._count.invitations
                      : v.invitations?.[0]?.completed
                        ? "Submitted"
                        : "Pending"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No surveys match this view.</Empty>
        )}
        <Pages page={page} set={setPage} size={list.data?.length ?? 0} />
      </Card>
    </>
  );
}
