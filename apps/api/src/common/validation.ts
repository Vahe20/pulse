import { BadRequestException } from "@nestjs/common";
import { z } from "zod";
export function parse<T extends z.ZodTypeAny>(
  schema: T,
  value: unknown,
): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new BadRequestException(
      result.error.issues
        .map((i) => i.path.join(".") + " " + i.message)
        .join(", "),
    );
  return result.data;
}
export const uuid = (v: unknown) => parse(z.string().uuid(), v);
export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().max(160).default(""),
  sort: z.enum(["asc", "desc"]).default("desc"),
});
export function paging(value: unknown) {
  const p = parse(pageSchema, value);
  return { ...p, skip: (p.page - 1) * p.limit, take: p.limit };
}
