import {
  BadRequestException,
  ConflictException,
  Injectable,
} from "@nestjs/common";
import { z } from "zod";

import { Actor, allow } from "../auth/access";
import { parse, uuid } from "../common/validation";
import { Db } from "../database/db";
import { surveyScope } from "../surveys/survey-scope";
import { sentiment } from "./sentiment";

@Injectable()
export class AnalysisService {
  constructor(private readonly db: Db) {}
  async create(a: Actor, id: string) {
    allow(a, "EDU_LEAD", "SYSTEM_ADMIN");
    const s = await this.db.survey.findUniqueOrThrow({
      where: { id: uuid(id) },
      include: { _count: { select: { responses: true } } },
    });
    if (s.anonymous && !["CLOSED", "ARCHIVED"].includes(s.status))
      throw new ConflictException(
        "Anonymous feedback is analyzed after closing",
      );
    if (s._count.responses < s.minimum)
      throw new ConflictException("Insufficient responses");
    if (
      process.env.DEMO_MODE !== "true" &&
      (!process.env.OPENAI_API_KEY || process.env.ALLOW_EXTERNAL_AI !== "true")
    )
      throw new BadRequestException("Configure an approved AI provider first");
    return this.db.aIAnalysis.create({
      data: {
        surveyId: id,
        source: process.env.DEMO_MODE === "true" ? "DEMO" : "OPENAI",
      },
    });
  }
  async get(a: Actor, id: string) {
    allow(a, "EDU_LEAD", "SYSTEM_ADMIN", "DIRECTOR", "ADMIN_LEAD", "LECTURER");
    await this.db.survey.findFirstOrThrow({
      where: { id: uuid(id), ...surveyScope(a) },
    });
    return this.db.aIAnalysis.findFirst({
      where: {
        surveyId: id,
        ...(["EDU_LEAD", "SYSTEM_ADMIN"].includes(a.role)
          ? {}
          : { status: "PUBLISHED" }),
      },
      orderBy: { createdAt: "desc" },
      include: { themes: true },
    });
  }
  async review(a: Actor, id: string, raw: unknown) {
    allow(a, "SYSTEM_ADMIN", "EDU_LEAD");
    const b = parse(
      z.object({
        publish: z.boolean(),
        summary: z.string().trim().min(1).max(12000),
        themes: z.array(
          z.object({
            id: z.string().uuid(),
            title: z.string().trim().min(1).max(200),
            sentiment,
          }),
        ),
      }),
      raw,
    );
    return this.db.$transaction(async (tx) => {
      if (
        !(
          await tx.aIAnalysis.updateMany({
            where: { id: uuid(id), status: "REVIEW" },
            data: {
              summary: b.summary,
              status: b.publish ? "PUBLISHED" : "REVIEW",
            },
          })
        ).count
      )
        throw new ConflictException();
      for (const t of b.themes)
        if (
          !(
            await tx.theme.updateMany({
              where: { id: t.id, analysisId: id },
              data: { title: t.title, sentiment: t.sentiment },
            })
          ).count
        )
          throw new BadRequestException();
      await tx.auditLog.create({
        data: {
          actorId: a.id,
          resourceId: id,
          action: b.publish ? "analysis.published" : "analysis.reviewed",
        },
      });
      return { ok: true };
    });
  }
}
