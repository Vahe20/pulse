import { Controller, Get, Param, Query, Res, UseGuards } from "@nestjs/common";
import type { Response } from "express";

import { Actor, Current } from "../auth/access";
import { SessionGuard } from "../auth/session.guard";
import { uuid } from "../common/validation";
import { ReportsService } from "./reports.service";
@Controller()
@UseGuards(SessionGuard)
export class ReportsController {
  constructor(private readonly service: ReportsService) {}
  @Get("reports")
  report(@Current() a: Actor, @Query() raw: unknown) {
    return this.service.report(a, raw);
  }
  @Get("surveys/:id/analytics")
  detail(@Current() a: Actor, @Param("id") id: string) {
    return this.service.report(a, { surveyId: uuid(id) });
  }
  @Get("reports/csv")
  async csv(@Current() a: Actor, @Query() raw: unknown, @Res() res: Response) {
    const d = await this.service.report(a, raw);
    const cell = (v: string | number | null) =>
      '"' +
      String(v ?? "")
        .replace(/^(\s*[=+@-])/, "'$1")
        .replaceAll('"', '""') +
      '"';
    const rows = [
      ["Metric", "Value"],
      ...Object.entries(d)
        .filter(([, v]) => typeof v === "number" || v === null)
        .map(([k, v]) => [k, v as number | null]),
      [],
      ["Survey", "Score", "Group", "Lecturer", "Responses", "Invited"],
      ...d.timeline.map((s) => [
        s.title,
        s.score,
        s.groups,
        s.lecturer,
        s.responses,
        s.invited,
      ]),
      [],
      ["Criterion", "Previous", "Current", "Difference", "Percent"],
      ...d.trends.map((t) => [
        t.criterion,
        t.previousScore,
        t.score,
        t.absolute,
        t.percent,
      ]),
    ];
    res
      .attachment("pulse-report.csv")
      .type("text/csv")
      .send("\ufeff" + rows.map((row) => row.map(cell).join(",")).join("\r\n"));
  }
}
