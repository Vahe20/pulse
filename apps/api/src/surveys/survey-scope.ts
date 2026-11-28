import { Prisma } from "@prisma/client";

import { Actor } from "../auth/access";
export function surveyScope(a: Actor): Prisma.SurveyWhereInput {
  if (a.role === "STUDENT")
    return { invitations: { some: { studentId: a.id } } };
  if (a.role === "LECTURER")
    return { lecturer: { userId: a.id }, status: { not: "DRAFT" } };
  return {};
}
