import { Prisma } from "@prisma/client";

import { Actor, allow } from "../auth/access";
export function issueScope(a: Actor): Prisma.IssueWhereInput {
  allow(a, "EDU_LEAD", "ADMIN_LEAD", "DIRECTOR", "SYSTEM_ADMIN", "LECTURER");
  if (a.role === "LECTURER")
    return { assigneeId: a.id, survey: { lecturer: { userId: a.id } } };
  if (a.role === "ADMIN_LEAD")
    return {
      OR: [
        { category: { in: ["Administration", "Technology"] } },
        { assigneeId: a.id },
      ],
    };
  if (a.role === "EDU_LEAD")
    return { OR: [{ category: "Education" }, { assigneeId: a.id }] };
  return {};
}
