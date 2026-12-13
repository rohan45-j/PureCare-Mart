import { z } from "zod";

export const customerRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  phone: z
    .string()
    .trim()
    .min(10, "Valid phone number is required")
    .max(20),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const customerLoginSchema = z.object({
  identifier: z.string().trim().min(3, "Email or phone number is required"),
  password: z.string().min(1, "Password is required"),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Valid staff email is required"),
  password: z.string().min(1, "Password is required"),
});

export const createAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(10).max(20).optional().or(z.literal("")),
  password: z.string().min(10, "Staff password must be at least 10 characters").max(128),
  roleId: z.string().min(1),
  isActive: z.boolean().optional().default(true),
});

export const updateAdminUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  roleId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(10).max(128).optional(),
});

export const roleInputSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(255).optional().nullable(),
  permissionKeys: z.array(z.string().min(1)).default([]),
});
