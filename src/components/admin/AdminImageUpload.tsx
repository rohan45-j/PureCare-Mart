"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Image as ImageIcon, Upload, X } from "lucide-react";
import { useAdmin } from "./AdminProviders";

const FOLDER_SPECS: Record<
  "products" | "categories" | "brands" | "banners" | "settings",
  { size: string; formats: string }
> = {
  products: {
    size: "Slot: 800 × 800 px (1:1 Square)",
    formats: "PNG, JPG, WebP, SVG • Full product shown inside square frame • Max 5 MB",
  },
  categories: {
    size: "Slot: 120 × 120 px – 256 × 256 px (1:1 Square)",
    formats: "PNG, SVG, WebP • Clean centered category icon • Max 5 MB",
  },
  brands: {
    size: "Slot: 240 × 80 px (3:1 Horizontal Logo)",
    formats: "PNG, SVG, WebP • Auto-scaled cleanly inside brand showcase • Max 5 MB",
  },
  banners: {
    size: "Slot: 1376 × Auto px (Hero) / 672 × Auto px (Promo)",
    formats: "Full uploaded banner shown without cropping • PNG, JPG, WebP, SVG • Max 5 MB",
  },
  settings: {
    size: "Slot: ~200 × 60 px Logo / 64 × 64 px Favicon",
    formats: "Transparent PNG, SVG, WebP, ICO • Max 5 MB",
  },
};

export function AdminImageUpload({
  label,
  folder,
  value,
  onChange,
  onMultipleChange,
  multiple = false,
  hint,
  recommendedSize,
  placeholder = "https://... or upload an image",
  hideEmptyPreview = false,
}: {
  label: string;
  folder: "products" | "categories" | "brands" | "banners" | "settings";
  value: string;
  onChange: (url: string) => void;
  onMultipleChange?: (urls: string[]) => void;
  multiple?: boolean;
  hint?: string;
  recommendedSize?: string;
  placeholder?: string;
  hideEmptyPreview?: boolean;
}) {
  const { notify } = useAdmin();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [fileBytes, setFileBytes] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState(false);

  const spec = FOLDER_SPECS[folder];
  const sizeBadge = recommendedSize || spec.size;
  const helperNote = hint || spec.formats;

  useEffect(() => {
    setDims(null);
    setPreviewError(false);
  }, [value]);

  async function handleFiles(files: FileList) {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    setUploading(true);
    const uploadedUrls: string[] = [];
    let lastSize = fileArray[fileArray.length - 1]?.size ?? null;
    try {
      for (let i = 0; i < fileArray.length; i++) {
        setUploadProgress(
          fileArray.length > 1 ? `${i + 1}/${fileArray.length}` : ""
        );
        const form = new FormData();
        form.append("file", fileArray[i]);
        form.append("folder", folder);

        const res = await fetch("/api/admin/media/upload", {
          method: "POST",
          body: form,
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          notify(
            json.error?.message || `Failed to upload ${fileArray[i].name}`,
            "error"
          );
          continue;
        }
        lastSize = fileArray[i].size;
        uploadedUrls.push(json.data.url);
      }

      if (uploadedUrls.length > 0) {
        setFileBytes(lastSize);
        if (onMultipleChange) {
          onMultipleChange(uploadedUrls);
        } else {
          for (const url of uploadedUrls) {
            onChange(url);
          }
        }
        notify(
          uploadedUrls.length > 1
            ? `${uploadedUrls.length} images uploaded`
            : "Image uploaded"
        );
      }
    } catch {
      notify("Network error during upload", "error");
    } finally {
      setUploading(false);
      setUploadProgress("");
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <label className="block text-xs font-bold text-slate-800">
          {label}
        </label>
        <span className="rounded bg-[#E6F4F1] px-2 py-0.5 text-[10px] font-bold text-[#128C7E]">
          {sizeBadge}
        </span>
      </div>

      <p className="text-[11px] text-slate-500">{helperNote}</p>

      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded border border-slate-300 px-3 text-xs focus:border-[#128C7E] focus:outline-none"
        />
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept="image/jpeg,image/png,image/webp,image/svg+xml,image/x-icon"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              void handleFiles(e.target.files);
            }
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-700 hover:border-[#F05C4F] hover:text-[#F05C4F] disabled:opacity-60"
        >
          <Upload className="h-3.5 w-3.5" />
          <span>
            {uploading
              ? uploadProgress
                ? `Uploading ${uploadProgress}...`
                : "Uploading..."
              : multiple
                ? "Upload Images"
                : "Upload"}
          </span>
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear image"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-200 text-slate-400 hover:text-red-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {value ? (
        <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
          <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white p-1">
            {previewError ? (
              <AlertCircle className="h-5 w-5 text-red-500" />
            ) : (
              <img
                src={value}
                alt={label}
                onLoad={(e) => {
                  setPreviewError(false);
                  if (
                    e.currentTarget.naturalWidth > 0 &&
                    e.currentTarget.naturalHeight > 0
                  ) {
                    setDims({
                      w: e.currentTarget.naturalWidth,
                      h: e.currentTarget.naturalHeight,
                    });
                  }
                }}
                onError={() => {
                  setPreviewError(true);
                  setDims(null);
                }}
                className="h-full w-full object-contain"
              />
            )}
          </div>
          <div className="min-w-0 text-[11px]">
            {previewError ? (
              <p className="font-bold text-red-600">
                Image preview could not load — check URL or re-upload
              </p>
            ) : (
              <>
                <p className="font-bold text-[#128C7E]">
                  Visible Image Preview
                </p>
                {dims && (
                  <p className="text-slate-700">
                    Actual Image Size:{" "}
                    <strong>
                      {dims.w} × {dims.h} px
                    </strong>
                    {dims.h > 0 && (
                      <span className="ml-1 text-slate-500">
                        ({(dims.w / dims.h).toFixed(2)}:1)
                      </span>
                    )}
                    {fileBytes !== null && (
                      <span className="ml-1.5 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        {fileBytes >= 1024 * 1024
                          ? `${(fileBytes / (1024 * 1024)).toFixed(2)} MB`
                          : `${Math.max(1, Math.round(fileBytes / 1024))} KB`}
                      </span>
                    )}
                  </p>
                )}
              </>
            )}
            <p className="truncate text-slate-400">{value}</p>
          </div>
        </div>
      ) : (
        !hideEmptyPreview && (
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-3 py-2 text-[11px] text-slate-400">
            <ImageIcon className="h-4 w-4 shrink-0" />
            <span>No image selected yet ({sizeBadge})</span>
          </div>
        )
      )}
    </div>
  );
}
