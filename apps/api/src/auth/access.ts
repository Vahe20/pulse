import {
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import type { RoleName } from "@prisma/client";
import type { Request } from "express";
export type Actor = {
  id: string;
  role: RoleName;
  name: string;
  sessionId: string;
};
export const Current = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<Request & { actor: Actor }>().actor,
);
export function allow(actor: Actor, ...roles: RoleName[]) {
  if (!roles.includes(actor.role)) throw new ForbiddenException();
}
