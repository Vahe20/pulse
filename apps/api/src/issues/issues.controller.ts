import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";

import { Actor, Current } from "../auth/access";
import { SessionGuard } from "../auth/session.guard";
import { IssuesService } from "./issues.service";
@Controller("issues")
@UseGuards(SessionGuard)
export class IssuesController {
  constructor(private readonly service: IssuesService) {}
  @Get()
  list(@Current() a: Actor, @Query() raw: unknown) {
    return this.service.list(a, raw);
  }
  @Get(":id")
  detail(@Current() a: Actor, @Param("id") id: string) {
    return this.service.detail(a, id);
  }
  @Get(":id/followup")
  followup(@Current() a: Actor, @Param("id") id: string) {
    return this.service.followup(a, id);
  }
  @Post()
  create(@Current() a: Actor, @Body() raw: unknown) {
    return this.service.create(a, raw);
  }
  @Put(":id")
  change(@Current() a: Actor, @Param("id") id: string, @Body() raw: unknown) {
    return this.service.change(a, id, raw);
  }
}
