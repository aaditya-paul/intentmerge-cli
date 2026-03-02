// Zod is commonly used for runtime schema validation in React apps
// This example assumes: npm install zod

import { z } from "zod";

export const userSchema = z.object({
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email("Invalid email address"),
  age: z.number().int().min(18, "Must be at least 18 years old"),
});

export type UserFormData = z.infer<typeof userSchema>;
