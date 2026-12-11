import { z } from "zod";

// bcrypt considers at most 72 bytes; check bytes rather than UTF-16 code units.
const passwordBytesInRange = (v: string) => {
  const bytes = Buffer.byteLength(v, "utf8");
  return bytes >= 8 && bytes <= 72;
};
const passwordNotTooLong = (v: string) => Buffer.byteLength(v, "utf8") <= 72;

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(120),
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: z.string().refine(passwordBytesInRange, { message: "Password must be 8-72 bytes." }),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z
      .string()
      .trim()
      .email()
      .max(254)
      .transform((v) => v.toLowerCase()),
    password: z
      .string()
      .min(1)
      .refine(passwordNotTooLong, { message: "Password must be at most 72 bytes." }),
  }),
});

export type RegisterBody = z.infer<typeof registerSchema>["body"];
export type LoginBody = z.infer<typeof loginSchema>["body"];
