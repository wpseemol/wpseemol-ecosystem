/**
 * Multipart upload with real progress (shared — identical in every app with
 * image uploads; tic-tac-toe is the source). `fetch` can't report upload
 * progress, so this uses XMLHttpRequest.
 */
export type UploadProgress = {
  /** Bytes sent so far. */
  loaded: number;
  /** Total request bytes (file + form fields). */
  total: number;
};

export type UploadProgressHandler = (progress: UploadProgress) => void;

export function sendFormWithProgress<T>(
  url: string,
  form: FormData,
  opts: {
    headers?: Headers;
    method?: string;
    onProgress?: UploadProgressHandler;
  } = {},
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(opts.method ?? "POST", url);
    xhr.withCredentials = true;
    opts.headers?.forEach((value, key) => {
      if (key.toLowerCase() !== "content-type") xhr.setRequestHeader(key, value);
    });

    xhr.upload.onprogress = (e) => {
      if (!opts.onProgress) return;
      const total = e.lengthComputable ? e.total : 0;
      opts.onProgress({ loaded: e.loaded, total: total || e.loaded });
    };

    xhr.onload = () => {
      let data: (T & { error?: string }) | null = null;
      try {
        data = JSON.parse(xhr.responseText) as T & { error?: string };
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data) {
        resolve(data);
        return;
      }
      reject(new Error(data?.error || `Upload failed (${xhr.status || "network"})`));
    };
    xhr.onerror = () => reject(new Error("Upload failed — check your connection."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));

    xhr.send(form);
  });
}
