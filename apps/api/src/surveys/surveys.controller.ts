import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";

import { Actor, Current } from "../auth/access";
import { SessionGuard } from "../auth/session.guard";
import { SurveysService } from "./surveys.service";
@Controller("surveys")
@UseGuards(SessionGuard)
export class SurveysController {
  constructor(private readonly service: SurveysService) {}
  @Get()
  list(@Current() a: Actor, @Query() q: unknown) {
    return this.service.list(a, q);
  }
  @Get(":id")
  detail(@Current() a: Actor, @Param("id") id: string) {
    return this.service.detail(a, id);
  }
  @Get(":id/results")
  @Header("Cache-Control", "private, no-store")
  results(@Current() a: Actor, @Param("id") id: string) {
    return this.service.results(a, id);
  }
  @Get(":id/results/participants")
  @Header("Cache-Control", "private, no-store")
  participants(
    @Current() a: Actor,
    @Param("id") id: string,
    @Query() query: unknown,
  ) {
    return this.service.participantResults(a, id, query);
  }
  @Get(":id/invitations")
  invitations(
    @Current() a: Actor,
    @Param("id") id: string,
    @Query() query: unknown,
  ) {
    return this.service.invitations(a, id, query);
  }
  @Post()
  create(@Current() a: Actor, @Body() raw: unknown) {
    return this.service.create(a, raw);
  }
  @Put(":id")
  edit(@Current() a: Actor, @Param("id") id: string, @Body() raw: unknown) {
    return this.service.edit(a, id, raw);
  }
  @Post(":id/publish")
  publish(@Current() a: Actor, @Param("id") id: string) {
    return this.service.publish(a, id);
  }
  @Post(":id/archive")
  archive(@Current() a: Actor, @Param("id") id: string) {
    return this.service.archive(a, id);
  }
  @Post(":id/responses")
  submit(@Current() a: Actor, @Param("id") id: string, @Body() raw: unknown) {
    return this.service.submit(a, id, raw);
  }
}
