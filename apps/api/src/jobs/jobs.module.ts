import { Module } from "@nestjs/common";

import { AnalysisModule } from "../analysis/analysis.module";
import { DatabaseModule } from "../database/database.module";
import { Jobs } from "./jobs.service";

@Module({
  imports: [AnalysisModule, DatabaseModule],
  providers: [Jobs],
  exports: [Jobs],
})
export class JobsModule {}
