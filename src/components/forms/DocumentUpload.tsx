import { useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2, UploadCloud } from "lucide-react";
import {
  deleteStorageFile,
  getFileDownloadUrl,
  uploadCoverImage,
  uploadDocument,
  validateDocumentFile,
  type UploadedFile,
} from "@/services/storage.service";
import { formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/feedback";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface DocumentFileValue {
  path: string;
  name: string;
  type: string;
  size: number;
}

export function DocumentUpload({
  writingId,
  value,
  onChange,
  maxSizeMb = 10,
  disabled = false,
}: {
  writingId: string;
  value: DocumentFileValue | null;
  onChange: (file: DocumentFileValue | null) => void;
  maxSizeMb?: number;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setError(null);
    const validation = await validateDocumentFile(file, maxSizeMb);
    if (!validation.valid) {
      setError(validation.reason);
      toast.error(validation.reason);
      return;
    }
    setUploading(true);
    setProgress(0);
    try {
      const uploaded: UploadedFile = await uploadDocument(file, writingId, setProgress, maxSizeMb);
      if (value?.path && value.path !== uploaded.path) {
        void deleteStorageFile(value.path);
      }
      onChange({ path: uploaded.path, name: uploaded.name, type: uploaded.type, size: uploaded.size });
      toast.success("Document uploaded. It will remain private until publication is authorized.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "The upload failed. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void handleFile(file);
  };

  const onDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (disabled || uploading) return;
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  if (value) {
    return (
      <div className="rounded-lg border border-border bg-white p-4">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{value.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatBytes(value.size)} · {value.name.split(".").pop()?.toUpperCase()} · Stored privately
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">The document becomes public only after approval and explicit publication authorization.</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={disabled || uploading}
            onClick={() => {
              const path = value.path;
              onChange(null);
              void deleteStorageFile(path);
            }}
            aria-label="Remove uploaded document"
            className="text-muted-foreground hover:text-red-600"
          >
            <Trash2 />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled && !uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center transition-colors",
          dragging && "border-blue-400 bg-blue-50",
          (disabled || uploading) && "opacity-70",
        )}
      >
        {uploading ? (
          <>
            <Loader2 className="size-6 animate-spin text-blue-700" />
            <p className="mt-3 text-sm font-medium">Uploading… {progress}%</p>
            <Progress value={progress} className="mt-3 max-w-xs" />
          </>
        ) : (
          <>
            <UploadCloud className="size-7 text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-700">Drag and drop your document here</p>
            <p className="mt-1 text-xs text-muted-foreground">PDF, DOC or DOCX · maximum {maxSizeMb} MB</p>
            <Button type="button" variant="outline" size="sm" className="mt-4 bg-white" disabled={disabled} onClick={() => inputRef.current?.click()}>
              Choose file
            </Button>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          onChange={onInputChange}
          disabled={disabled || uploading}
          aria-label="Upload writing document"
        />
      </div>
      {error && <p className="mt-2 text-xs text-red-600" role="alert">{error}</p>}
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        The file is validated for extension, MIME type, size and file signature. DOCX documents are converted to a safe reading
        representation for the public library after approval; legacy DOC files are offered as downloads.
      </p>
    </div>
  );
}

export function CoverUpload({
  writingId,
  value,
  onChange,
  onFileNameChange,
  disabled = false,
}: {
  writingId: string;
  value: string | null;
  onChange: (path: string | null) => void;
  onFileNameChange?: (name: string | null) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const localPreviewRef = useRef<string | null>(null);

  useEffect(() => {
    if (!value) {
      setPreview(null);
      return;
    }
    if (localPreviewRef.current) return;
    setPreview(null);
    let active = true;
    void getFileDownloadUrl(value)
      .then((url) => {
        if (active) setPreview(url);
      })
      .catch(() => {
        if (active) setPreview(null);
      });
    return () => {
      active = false;
    };
  }, [value]);

  useEffect(() => {
    return () => {
      if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
    };
  }, []);

  const handleFile = async (file: File) => {
    setError(null);
    if (file.size > 5 * 1024 * 1024) {
      setError("Cover images must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    setProgress(0);
    try {
      const uploaded = await uploadCoverImage(file, writingId, setProgress);
      if (value && value !== uploaded.path) {
        void deleteStorageFile(value);
      }
      onChange(uploaded.path);
      onFileNameChange?.(uploaded.name);
      if (localPreviewRef.current) URL.revokeObjectURL(localPreviewRef.current);
      const objectUrl = URL.createObjectURL(file);
      localPreviewRef.current = objectUrl;
      setPreview(objectUrl);
      toast.success("Cover image uploaded.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Cover upload failed.";
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {preview ? (
          <img src={preview} alt="Selected cover preview" className="h-20 w-32 rounded-md border border-border object-cover" />
        ) : (
          <div className="flex h-20 w-32 items-center justify-center rounded-md border border-dashed border-border bg-slate-50 text-[10px] text-muted-foreground">
            {value ? "Cover uploaded" : "No cover image"}
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={disabled || uploading} onClick={() => inputRef.current?.click()}>
              {uploading ? <Loader2 className="animate-spin" /> : <UploadCloud />}
              {uploading ? `${progress}%` : value ? "Replace cover" : "Upload cover"}
            </Button>
            {value && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || uploading}
                onClick={() => {
                  const path = value;
                  onChange(null);
                  onFileNameChange?.(null);
                  void deleteStorageFile(path);
                  if (localPreviewRef.current) {
                    URL.revokeObjectURL(localPreviewRef.current);
                    localPreviewRef.current = null;
                  }
                  setPreview(null);
                }}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">JPG, PNG or WebP · max 5 MB · optional</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={disabled || uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void handleFile(file);
          }}
          aria-label="Upload cover image"
        />
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
