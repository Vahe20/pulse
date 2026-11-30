import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  submissionSchema,
  SurveyInput,
  surveySchema,
  validateAnswers,
} from "@pulse/shared";

import { Actor, allow } from "../auth/access";
import { paging, parse, uuid } from "../common/validation";
import { Db } from "../database/db";
import { surveyScope } from "./survey-scope";

const questions = {
  orderBy: { position: "asc" },
  include: { options: { orderBy: { position: "asc" } } },
} as const;
function config(b: SurveyInput) {
  const { groupIds, questions: items, ...survey } = b;
  return {
    ...survey,
    targets: { create: groupIds.map((groupId) => ({ groupId })) },
    questions: {
      create: items.map(({ options, ...q }, position) => ({
        ...q,
        position,
        options: {
          create: options.map((label, i) => ({ label, position: i })),
        },
      })),
    },
  };
}
@Injectable()
export class SurveysService {
  constructor(private readonly db: Db) {}
  list(a: Actor, q: unknown) {
    const p = paging(q);
    return this.db.survey.findMany({
      where: {
        ...surveyScope(a),
        title: { contains: p.search, mode: "insensitive" },
      },
      select: {
        id: true,
        title: true,
        status: true,
        startAt: true,
        endAt: true,
        anonymous: true,
        ...(a.role === "STUDENT"
          ? {
              invitations: {
                where: { studentId: a.id },
                select: { completed: true },
              },
            }
          : { _count: { select: { invitations: true, responses: true } } }),
      },
      skip: p.skip,
      take: p.take,
      orderBy: [{ startAt: p.sort }, { id: "asc" }],
    });
  }
  async detail(a: Actor, id: string) {
    const s = await this.db.survey.findFirst({
      where: { id: uuid(id), ...surveyScope(a) },
      include: {
        questions,
        targets: { include: { group: true } },
        lecturer: { select: { user: { select: { name: true } } } },
        ...(a.role === "STUDENT"
          ? {
              invitations: {
                where: { studentId: a.id },
                select: { completed: true },
              },
            }
          : { _count: { select: { invitations: true, responses: true } } }),
      },
    });
    if (!s) throw new NotFoundException();
    return s;
  }
  async invitations(a: Actor, id: string, query: unknown) {
    allow(a, "EDU_LEAD", "SYSTEM_ADMIN");
    const p = paging(query);
    await this.db.survey.findFirstOrThrow({
      where: { id: uuid(id), anonymous: false, ...surveyScope(a) },
      select: { id: true },
    });
    return this.db.surveyInvitation.findMany({
      where: {
        surveyId: id,
        survey: { anonymous: false },
        student: { name: { contains: p.search, mode: "insensitive" } },
      },
      select: {
        id: true,
        completed: true,
        student: { select: { name: true } },
        notifications: {
          select: { sequence: true, status: true },
          orderBy: { sequence: "desc" },
          take: 1,
        },
      },
      orderBy: [{ student: { name: p.sort } }, { id: "asc" }],
      skip: p.skip,
      take: p.take,
    });
  }
  async results(a: Actor, id: string) {
    allow(a, "EDU_LEAD", "SYSTEM_ADMIN", "ADMIN_LEAD", "DIRECTOR", "LECTURER");
    const survey = await this.db.survey.findFirstOrThrow({
      where: { id: uuid(id), ...surveyScope(a) },
      select: {
        id: true,
        anonymous: true,
        status: true,
        minimum: true,
        _count: { select: { responses: true } },
        questions: { ...questions, where: { kind: { not: "TEXT" } } },
      },
    });
    const minimum = survey.minimum;
    if (["DRAFT", "SCHEDULED"].includes(survey.status))
      return { status: "NOT_STARTED", minimum } as const;
    if (survey.anonymous && !["CLOSED", "ARCHIVED"].includes(survey.status))
      return { status: "WAITING_FOR_CLOSE", minimum } as const;
    if (survey._count.responses < minimum)
      return { status: "BELOW_MINIMUM", minimum } as const;

    const rows = await this.db.$queryRaw<
      { questionId: string; value: string; votes: number; sample: number }[]
    >(Prisma.sql`
      WITH selections AS (
        SELECT q.id AS "questionId", r.id AS "responseId", selected.value
        FROM "SurveyResponse" r
        JOIN "Answer" a ON a."responseId" = r.id
        JOIN "SurveyQuestion" q ON q.id = a."questionId" AND q."surveyId" = r."surveyId"
        CROSS JOIN LATERAL jsonb_array_elements_text(
          CASE
            WHEN q.kind = 'MULTIPLE' AND jsonb_typeof(a.value) = 'array' THEN a.value
            WHEN q.kind IN ('RATING', 'SINGLE') THEN jsonb_build_array(a.value)
            ELSE '[]'::jsonb
          END
        ) AS selected(value)
        WHERE r."surveyId" = ${survey.id}::uuid AND (
          (q.kind = 'RATING' AND jsonb_typeof(a.value) = 'number'
            AND selected.value IN ('1', '2', '3', '4', '5'))
          OR (q.kind IN ('SINGLE', 'MULTIPLE') AND EXISTS (
            SELECT 1 FROM "SurveyOption" o WHERE o."questionId" = q.id
              AND o.id::text = selected.value
          ))
        )
      ), samples AS (
        SELECT "questionId", COUNT(DISTINCT "responseId")::int AS sample
        FROM selections GROUP BY "questionId"
        HAVING COUNT(DISTINCT "responseId") >= ${minimum}
      )
      SELECT s."questionId", s.value, COUNT(DISTINCT s."responseId")::int AS votes, m.sample
      FROM selections s JOIN samples m USING ("questionId")
      GROUP BY s."questionId", s.value, m.sample
    `);
    const distributions = new Map<
      string,
      { sample: number; votes: Map<string, number> }
    >();
    for (const row of rows) {
      const distribution = distributions.get(row.questionId) ?? {
        sample: row.sample,
        votes: new Map<string, number>(),
      };
      distribution.votes.set(row.value, row.votes);
      distributions.set(row.questionId, distribution);
    }
    return {
      status: "READY",
      minimum,
      questions: survey.questions.map((question) => {
        const distribution = distributions.get(question.id);
        return {
          id: question.id,
          distribution: distribution
            ? {
                sample: distribution.sample,
                bins: (question.kind === "RATING"
                  ? ["1", "2", "3", "4", "5"].map((label) => ({
                      id: label,
                      label,
                    }))
                  : question.options
                ).map(({ id, label }) => ({
                  label,
                  count: distribution.votes.get(id) ?? 0,
                })),
              }
            : null,
        };
      }),
    } as const;
  }
  async participantResults(a: Actor, id: string, query: unknown) {
    allow(a, "EDU_LEAD", "SYSTEM_ADMIN");
    const p = paging(query);
    const where = { id: uuid(id), ...surveyScope(a), anonymous: false };
    await this.db.survey.findFirstOrThrow({ where, select: { id: true } });
    return this.db.surveyResponse.findMany({
      where: {
        surveyId: id,
        survey: where,
        student: { name: { contains: p.search, mode: "insensitive" } },
      },
      select: {
        id: true,
        student: { select: { name: true } },
        answers: {
          where: { question: { surveyId: id } },
          select: { questionId: true, value: true },
        },
      },
      orderBy: [{ student: { name: p.sort } }, { id: "asc" }],
      skip: p.skip,
      take: p.take,
    });
  }
  async create(a: Actor, raw: unknown) {
    allow(a, "SYSTEM_ADMIN", "EDU_LEAD");
    const b = parse(surveySchema, raw);
    return this.db.survey.create({
      data: { ...config(b), creatorId: a.id },
      select: { id: true },
    });
  }
  async edit(a: Actor, id: string, raw: unknown) {
    allow(a, "SYSTEM_ADMIN", "EDU_LEAD");
    uuid(id);
    const b = parse(surveySchema, raw);
    return this.db.$transaction(async (tx) => {
      if (
        !(
          await tx.survey.updateMany({
            where: { id, status: "DRAFT" },
            data: { updatedAt: new Date() },
          })
        ).count
      )
        throw new ConflictException("Only draft surveys can be edited");
      await tx.surveyTarget.deleteMany({ where: { surveyId: id } });
      await tx.surveyQuestion.deleteMany({ where: { surveyId: id } });
      return tx.survey.update({
        where: { id },
        data: config(b),
        select: { id: true },
      });
    });
  }
  async publish(a: Actor, id: string) {
    allow(a, "SYSTEM_ADMIN", "EDU_LEAD");
    const result = await this.db.survey.updateMany({
      where: { id: uuid(id), status: "DRAFT", endAt: { gt: new Date() } },
      data: { status: "SCHEDULED" },
    });
    if (!result.count)
      throw new ConflictException("Publish an unexpired draft");
    return { status: "SCHEDULED" };
  }
  async archive(a: Actor, id: string) {
    allow(a, "SYSTEM_ADMIN", "EDU_LEAD");
    if (
      !(
        await this.db.survey.updateMany({
          where: { id: uuid(id), status: { in: ["CLOSED", "DRAFT"] } },
          data: { status: "ARCHIVED" },
        })
      ).count
    )
      throw new ConflictException("Archive a closed survey or draft");
    return { status: "ARCHIVED" };
  }
  async submit(a: Actor, id: string, raw: unknown) {
    allow(a, "STUDENT");
    uuid(id);
    const { answers } = parse(submissionSchema, raw);
    return this.db.$transaction(async (tx) => {
      const survey = await tx.survey.findFirstOrThrow({
        where: { id, ...surveyScope(a) },
        include: { questions },
      });
      const error = validateAnswers(survey.questions, answers);
      if (error) throw new BadRequestException(error);
      const accepted = await tx.surveyInvitation.updateMany({
        where: {
          surveyId: id,
          studentId: a.id,
          completed: false,
          survey: {
            status: "ACTIVE",
            startAt: { lte: new Date() },
            endAt: { gt: new Date() },
          },
        },
        data: {
          completed: true,
          nextReminder: null,
          ...(survey.anonymous ? { updatedAt: new Date(0) } : {}),
        },
      });
      if (!accepted.count)
        throw new ConflictException("Survey closed or already submitted");
      await tx.surveyResponse.create({
        data: {
          surveyId: id,
          studentId: survey.anonymous ? null : a.id,
          answers: {
            create: Object.entries(answers)
              .filter(([, v]) => v !== "" && !(Array.isArray(v) && !v.length))
              .map(([questionId, value]) => ({ questionId, value })),
          },
        },
      });
      return { submitted: true };
    });
  }
}
