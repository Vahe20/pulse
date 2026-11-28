import { Module } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";

import { AnalysisModule } from "./analysis/analysis.module";
import { AuthModule } from "./auth/auth.module";
import { HttpExceptionFilter } from "./common/http-exception.filter";
import { DatabaseModule } from "./database/database.module";
import { DirectoryModule } from "./directory/directory.module";
import { HealthController } from "./health/health.controller";
import { IssuesModule } from "./issues/issues.module";
import { JobsModule } from "./jobs/jobs.module";
import { ReportsModule } from "./reports/reports.module";
import { SurveysModule } from "./surveys/surveys.module";

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    DirectoryModule,
    SurveysModule,
    AnalysisModule,
    ReportsModule,
    IssuesModule,
    JobsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: HttpExceptionFilter }],
})
export class AppModule {}
