export interface SignedUploadResult {
  bucket: "audio" | "gallery";
  path: string;
  publicUrl: string;
}

interface UploadOptions {
  bucket: "audio" | "gallery";
  file: File;
  folder?: "bg" | "voice" | "scratch" | "splash";
  onProgress?: (percent: number) => void;
}

export async function uploadFileWithSignedUrl({
  bucket,
  file,
  folder,
  onProgress,
}: UploadOptions): Promise<SignedUploadResult> {
  const signRes = await fetch("/api/admin/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      bucket,
      fileName: file.name,
      contentType: file.type,
      folder,
    }),
  });

  const signData = (await signRes.json().catch(() => ({}))) as {
    signedUrl?: string;
    path?: string;
    publicUrl?: string;
    error?: string;
  };

  if (!signRes.ok || !signData.signedUrl || !signData.path || !signData.publicUrl) {
    throw new Error(signData.error ?? "Failed to get signed upload URL.");
  }

  const formData = new FormData();
  // Supabase Storage reads metadata before consuming the file stream
  formData.append("cacheControl", "3600");
  formData.append("", file);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signData.signedUrl as string, true);
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.max(2, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        let message = `Upload failed with status ${xhr.status}`;
        try {
          const parsed = JSON.parse(xhr.responseText) as { message?: string; error?: string };
          if (parsed.message || parsed.error) {
            message = parsed.message || parsed.error || message;
          }
        } catch {
          // Ignore non-JSON error responses
        }
        reject(new Error(message));
      }
    };

    xhr.onerror = () => reject(new Error("Network error during file upload."));
    xhr.onabort = () => reject(new Error("Upload was cancelled."));
    xhr.send(formData);
  });

  return {
    bucket,
    path: signData.path,
    publicUrl: signData.publicUrl,
  };
}

export interface PreSignedReactionUpload {
  fileExt: string;
  signedUrl: string;
  path: string;
  publicUrl: string;
  expiresAt: number;
}

export async function requestReactionUploadUrl(
  mimeType: string
): Promise<PreSignedReactionUpload> {
  const fileExt = mimeType.includes("mp4")
    ? "mp4"
    : mimeType.includes("quicktime")
      ? "mov"
      : "webm";

  const signRes = await fetch("/api/reactions/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mimeType, fileExt }),
  });

  const signData = (await signRes.json().catch(() => ({}))) as {
    signedUrl?: string;
    path?: string;
    publicUrl?: string;
    error?: string;
  };

  if (!signRes.ok || !signData.signedUrl || !signData.path || !signData.publicUrl) {
    throw new Error(signData.error ?? "Failed to initialize reaction upload.");
  }

  return {
    fileExt,
    signedUrl: signData.signedUrl,
    path: signData.path,
    publicUrl: signData.publicUrl,
    expiresAt: Date.now() + 1000 * 60 * 90,
  };
}

export async function uploadReactionVideoBlob(params: {
  blob: Blob;
  mimeType: string;
  durationSeconds: number;
  stageContext: "countdown" | "reveal" | "unlocked" | "experience";
  presigned?: PreSignedReactionUpload | null;
  onProgress?: (percent: number) => void;
}): Promise<void> {
  const { blob, mimeType, durationSeconds, stageContext, presigned, onProgress } = params;

  const signData =
    presigned && presigned.expiresAt > Date.now()
      ? presigned
      : await requestReactionUploadUrl(mimeType);

  const file = new File([blob], `reaction.${signData.fileExt}`, {
    type: mimeType || "video/webm",
  });
  const formData = new FormData();
  formData.append("cacheControl", "3600");
  formData.append("", file);

  if (onProgress) {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", signData.signedUrl, true);
      xhr.setRequestHeader("x-upsert", "false");

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.min(
            99,
            Math.max(2, Math.round((event.loaded / event.total) * 100))
          );
          onProgress(pct);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(100);
          resolve();
        } else {
          reject(new Error(`Reaction upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => reject(new Error("Network error while uploading reaction video."));
      xhr.onabort = () => reject(new Error("Reaction upload was cancelled."));
      xhr.send(formData);
    });
  } else {
    const putRes = await fetch(signData.signedUrl, {
      method: "PUT",
      headers: { "x-upsert": "false" },
      body: formData,
    });
    if (!putRes.ok) {
      throw new Error(`Reaction upload failed (${putRes.status})`);
    }
  }

  const saveRes = await fetch("/api/reactions", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      media_url: signData.publicUrl,
      storage_path: signData.path,
      mime_type: mimeType || "video/webm",
      duration_seconds: Math.max(1, Math.round(durationSeconds)),
      stage_context: stageContext,
    }),
  });

  if (!saveRes.ok) {
    const err = (await saveRes.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? "Failed to save reaction record.");
  }
}
