import { Injectable } from "@nestjs/common";
import { mentions } from "@pulse/shared";

import {
  DemoProvider,
  type Input,
  OpenAIProvider,
  type Provider,
  validateReferences,
} from "../ai";
import { Db } from "../database/db";

@Injectable()
export class AnalysisRunner {
  constructor(private readonly db: Db) {}
  async run(id: string) {
    const a = await this.db.aIAnalysis.findUniqueOrThrow({ where: { id } });
    if (!["QUEUED", "PROCESSING"].includes(a.status)) return;
    await this.db.aIAnalysis.updateMany({
      where: { id, status: "QUEUED" },
      data: { status: "PROCESSING" },
    });
    const answers = await this.db.answer.findMany({
      where: { response: { surveyId: a.surveyId }, question: { kind: "TEXT" } },
      select: { id: true, responseId: true, value: true },
      orderBy: { id: "asc" },
    });
    const names = await this.db.user.findMany({ select: { name: true } });
    const knownNames = [
      ...new Set(names.map((n) => n.name.trim()).filter((s) => s.length > 1)),
    ].sort((a, b) => b.length - a.length);
    const refs = new Map<string, { id: string; responseId: string }>();
    const input: Input[] = [];
    for (const answer of answers) {
      if (typeof answer.value !== "string" || !answer.value.trim()) continue;
      let text = answer.value
        .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[email]")
        .replace(/https?:\/\/\S+|\+?\d[\d ().-]{7,}\d/gi, "[redacted]");
      for (const name of knownNames) text = text.replaceAll(name, "[person]");
      const ref = String(input.length + 1);
      refs.set(ref, answer);
      input.push({ ref, text });
    }
    const provider: Provider =
      a.source === "DEMO" ? new DemoProvider() : new OpenAIProvider();
    const result = input.length
      ? await provider.analyze(input)
      : { summary: "No text feedback was submitted.", themes: [] };
    validateReferences(result, new Set(refs.keys()));
    await this.db.$transaction(async (tx) => {
      if (
        !(
          await tx.aIAnalysis.updateMany({
            where: { id, status: "PROCESSING" },
            data: { summary: result.summary, status: "REVIEW" },
          })
        ).count
      )
        return;
      for (const t of result.themes) {
        const supporting = t.refs.map((r) => refs.get(r)!);
        await tx.theme.create({
          data: {
            analysisId: id,
            title: t.title,
            description: t.description,
            sentiment: t.sentiment,
            confidence: t.confidence,
            suggestedAction: t.suggestedAction,
            mentions: mentions(supporting.map((a) => a.responseId)),
            comments: { create: supporting.map((a) => ({ answerId: a.id })) },
          },
        });
      }
    });
  }
}
