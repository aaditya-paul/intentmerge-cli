// Branch B: changed min age to 16 (different business requirement!) and added country field
import { z } from "zod";

export const userSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Invalid email address"),
  age: z.number().int().min(16, "Must be at least 16 years old"), // Branch B: changed 18 -> 16 (CONFLICT with A's 21)
  country: z
    .enum(["US", "UK", "CA", "AU"], {
      errorMap: () => ({ message: "Unsupported country" }),
    })
    .optional(), // Branch B: added country
});

export type UserFormData = z.infer<typeof userSchema>;
