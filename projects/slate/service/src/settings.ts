import { z } from "zod";

const inProgressLimit = z
  .int("Give a whole number")
  .min(1, "Give a limit of at least 1")
  .max(20, "Give a limit of at most 20");

export const settings = z.object({ inProgressLimit });

export type Settings = z.infer<typeof settings>;

export const storedSettings = z.object({
  inProgressLimit: inProgressLimit.default(3),
});
