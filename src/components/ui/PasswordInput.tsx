"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  leadingIcon?: React.ReactNode;
  variant?: "light" | "dark";
  wrapperClassName?: string;
}

export function PasswordInput({
  leadingIcon,
  variant = "light",
  wrapperClassName = "",
  className = "",
  ...rest
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  const isDark = variant === "dark";
  const defaultWrapper = isDark
    ? "flex h-11 items-center rounded-lg border border-slate-700 bg-slate-800 px-3 transition-colors focus-within:border-[#F05C4F]"
    : "flex h-11 items-center rounded-lg border border-slate-300 bg-white px-3 transition-all focus-within:border-[#F05C4F] focus-within:ring-4 focus-within:ring-[#F05C4F]/10";

  return (
    <div className={`${defaultWrapper} ${wrapperClassName}`}>
      {leadingIcon && <span className="mr-2.5 shrink-0">{leadingIcon}</span>}
      <input
        {...rest}
        type={visible ? "text" : "password"}
        className={`w-full min-w-0 bg-transparent text-sm focus:outline-none ${
          isDark
            ? "text-white placeholder:text-slate-500"
            : "text-slate-900 placeholder:text-slate-400"
        } ${className}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        title={visible ? "Hide password" : "Show password"}
        className={`ml-2 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors ${
          isDark
            ? "text-slate-400 hover:bg-slate-700 hover:text-white"
            : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        }`}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
