import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError } from "./errors";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function ok<T>(data: T, status = 200, meta?: PaginationMeta) {
  return NextResponse.json(
    meta ? { success: true, data, meta } : { success: true, data },
    { status }
  );
}

export function created<T>(data: T) {
  return ok(data, 201);
}

function formatValidationPath(path: PropertyKey[]): string {
  if (!path.length) return "";
  const parts: string[] = [];
  for (let i = 0; i < path.length; i += 1) {
    const seg = path[i];
    if (typeof seg === "number") continue;
    const key = String(seg);
    const next = path[i + 1];
    if (typeof next === "number") {
      const singular =
        key === "variants"
          ? "Variant"
          : key === "images"
            ? "Image"
            : key.replace(/s$/i, "");
      parts.push(`${singular} #${next + 1}`);
      continue;
    }
    const label = key
      .replace(/Id$/, "")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/^./, (c) => c.toUpperCase());
    parts.push(label);
  }
  return parts.join(" → ");
}

export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode }
    );
  }

  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    const readableIssues: string[] = [];
    for (const issue of error.issues) {
      const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
      if (!fieldErrors[key]) fieldErrors[key] = [];
      fieldErrors[key].push(issue.message);
      const label = formatValidationPath(issue.path);
      const line = label ? `${label}: ${issue.message}` : issue.message;
      if (!readableIssues.includes(line)) readableIssues.push(line);
    }

    const message =
      readableIssues.length > 0
        ? readableIssues.slice(0, 4).join(" | ")
        : "Invalid request payload";

    return NextResponse.json(
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message,
          details: fieldErrors,
        },
      },
      { status: 400 }
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const target = error.meta?.target;
      const fields = Array.isArray(target)
        ? target.map(String).join(", ")
        : typeof target === "string"
          ? target
          : "";
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: fields
              ? `Duplicate value for ${fields} — this value already exists`
              : "A record with this unique value already exists",
          },
        },
        { status: 409 }
      );
    }

    if (error.code === "P2025") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "NOT_FOUND",
            message: "Referenced record was not found",
          },
        },
        { status: 404 }
      );
    }

    if (error.code === "P2003") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONFLICT",
            message: "Operation violates a relational reference constraint",
          },
        },
        { status: 409 }
      );
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.error("[API_ERROR]", error);
  }

  return NextResponse.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected server error occurred",
      },
    },
    { status: 500 }
  );
}
