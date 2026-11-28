import { Controller, Get } from "@nestjs/common";

import { Db } from "../database/db";
import { Jobs } from "../jobs/jobs.service";

@Controller("health")
export class HealthController {
  constructor(
    private readonly db: Db,
    private jobs: Jobs,
  ) {}
  @Get() async check() {
    await this.db.$queryRaw`SELECT 1`;
    await this.jobs.ready();
    return { status: "ok" };
  }
}
