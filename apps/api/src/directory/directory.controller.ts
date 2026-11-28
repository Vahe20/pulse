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
import { DirectoryService } from "./directory.service";
@Controller()
@UseGuards(SessionGuard)
export class DirectoryController {
  constructor(private readonly service: DirectoryService) {}
  @Get("users")
  users(@Current() a: Actor, @Query() q: unknown) {
    return this.service.users(a, q);
  }
  @Post("users")
  user(@Current() a: Actor, @Body() raw: unknown) {
    return this.service.user(a, raw);
  }
  @Put("users/:id")
  updateUser(
    @Current() actor: Actor,
    @Param("id") id: string,
    @Body() raw: unknown,
  ) {
    return this.service.updateUser(actor, id, raw);
  }
  @Put("courses/:id")
  renameCourse(
    @Current() a: Actor,
    @Param("id") id: string,
    @Body() raw: unknown,
  ) {
    return this.service.renameCourse(a, id, raw);
  }
  @Put("groups/:id")
  renameGroup(
    @Current() a: Actor,
    @Param("id") id: string,
    @Body() raw: unknown,
  ) {
    return this.service.renameGroup(a, id, raw);
  }
  @Get("courses")
  courses(@Current() a: Actor, @Query() q: unknown) {
    return this.service.courses(a, q);
  }
  @Post("courses")
  course(@Current() a: Actor, @Body() raw: unknown) {
    return this.service.course(a, raw);
  }
  @Get("groups")
  groups(@Current() a: Actor, @Query() q: unknown) {
    return this.service.groups(a, q);
  }
  @Post("groups")
  group(@Current() a: Actor, @Body() raw: unknown) {
    return this.service.group(a, raw);
  }
  @Get("lecturers")
  lecturers(@Current() a: Actor, @Query() q: unknown) {
    return this.service.lecturers(a, q);
  }
  @Get("settings")
  settings(@Current() a: Actor) {
    return this.service.settings(a);
  }
  @Put("settings")
  settingsUpdate(@Current() a: Actor, @Body() raw: unknown) {
    return this.service.settingsUpdate(a, raw);
  }
  @Get("notifications")
  notifications(@Current() a: Actor, @Query() q: unknown) {
    return this.service.notifications(a, q);
  }
  @Post("groups/:id/members")
  member(@Current() a: Actor, @Param("id") id: string, @Body() b: unknown) {
    return this.service.member(a, id, b);
  }
}
