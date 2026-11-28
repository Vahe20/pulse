import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";

import { Db } from "../database/db";
import type { Actor } from "./access";
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly db: Db,
    private readonly jwt: JwtService,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request & { actor: Actor }>();
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new UnauthorizedException();
    let claims: { sub: string; sid: string };
    try {
      claims = await this.jwt.verifyAsync(token, {
        algorithms: ["HS256"],
        audience: "pulse-web",
        issuer: "pulse-api",
      });
    } catch {
      throw new UnauthorizedException();
    }
    const session = await this.db.refreshSession.findFirst({
      where: {
        id: claims.sid,
        userId: claims.sub,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
      include: { user: { include: { role: true } } },
    });
    if (!session) throw new UnauthorizedException();
    req.actor = {
      id: session.userId,
      sessionId: session.id,
      name: session.user.name,
      role: session.user.role.name,
    };
    return true;
  }
}
