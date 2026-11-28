import { z } from "zod";

export const sentiment = z.enum(["POSITIVE", "NEUTRAL", "NEGATIVE"]);
