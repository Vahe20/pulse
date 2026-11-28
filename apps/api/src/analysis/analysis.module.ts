import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database/database.module";
import { AnalysisController } from "./analysis.controller";
import { AnalysisRunner } from "./analysis.runner";
import { AnalysisService } from "./analysis.service";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [AnalysisController],
  providers: [AnalysisService, AnalysisRunner],
  exports: [AnalysisRunner],
})
export class AnalysisModule {}
