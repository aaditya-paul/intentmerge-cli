// Branch A: increased min age to 21, added phone field and maxLength to username
import { z } from "zod";

export const userSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(32, "Username too long"),
  email: z.string().email("Invalid email address"),
  age: z.number().int().min(21, "Must be at least 21 years old"), // Branch A: changed 18 -> 21
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{7,14}$/, "Invalid phone number")
    .optional(), // Branch A: added phone
});

export type UserFormData = z.infer<typeof userSchema>;
