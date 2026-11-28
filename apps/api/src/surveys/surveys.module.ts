import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database/database.module";
import { SurveysController } from "./surveys.controller";
import { SurveysService } from "./surveys.service";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [SurveysController],
  providers: [SurveysService],
})
export class SurveysModule {}
