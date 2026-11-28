import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { DatabaseModule } from "../database/database.module";
import { DirectoryController } from "./directory.controller";
import { DirectoryService } from "./directory.service";

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [DirectoryController],
  providers: [DirectoryService],
})
export class DirectoryModule {}
