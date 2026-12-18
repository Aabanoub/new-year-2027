export interface SignedUploadResult {
  bucket: "audio" | "gallery";
  path: string;
  publicUrl: string;
}

interface UploadOptions {
  bucket: "audio" | "gallery";
  file: File;
  folder?: "bg" | "voice" | "scratch";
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
