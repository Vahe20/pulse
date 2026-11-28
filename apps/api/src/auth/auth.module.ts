import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";

import { DatabaseModule } from "../database/database.module";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { SessionGuard } from "./session.guard";

@Module({
  imports: [
    DatabaseModule,
    JwtModule.registerAsync({
      useFactory() {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32)
          throw Error(
            "Set JWT_SECRET to a random value of at least 32 characters",
          );
        return { secret };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, SessionGuard],
  exports: [SessionGuard, JwtModule],
})
export class AuthModule {}
