import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";

import { Actor, Current } from "../auth/access";
import { SessionGuard } from "../auth/session.guard";
import { AnalysisService } from "./analysis.service";
@Controller()
@UseGuards(SessionGuard)
export class AnalysisController {
  constructor(private readonly service: AnalysisService) {}
  @Post("surveys/:id/analysis")
  create(@Current() a: Actor, @Param("id") id: string) {
    return this.service.create(a, id);
  }
  @Get("surveys/:id/analysis")
  get(@Current() a: Actor, @Param("id") id: string) {
    return this.service.get(a, id);
  }
  @Put("analyses/:id")
  review(@Current() a: Actor, @Param("id") id: string, @Body() raw: unknown) {
    return this.service.review(a, id, raw);
  }
}
