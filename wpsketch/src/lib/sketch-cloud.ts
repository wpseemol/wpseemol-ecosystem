import { flattenDocument } from "@/engine/canvasRenderer";
import { apiFetch, apiFetchBytes, googleLoginUrl, uploadForm } from "@/lib/auth";
import { exportDocument } from "@/lib/exportDocument";
import { putPendingDoc } from "@/lib/pending-doc";
import type { UploadProgressHandler } from "@/lib/upload-with-progress";
import type { EditorDocument } from "@/types/editor";

export type CloudProject = {
  id: string;
  name: string;
  width: number;
  height: number;
  bytes: number;
  thumbUrl: string;
  createdAt: string;
  updatedAt: string;
};

/** Same limits as backend-api `/v1/sketch/projects`. */
export const CLOUD_LIMITS = {
  name: 80,
  /** gzip project file */
  fileBytes: 4 * 1024 * 1024,
  thumbSide: 480,
};

const BASE = "/v1/sketch/projects";

export function cleanProjectName(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function projectNameError(value: string): string | null {
  const name = cleanProjectName(value);
  if (!name) return "Name is required.";
  if (name.length > CLOUD_LIMITS.name) return `Name can be at most ${CLOUD_LIMITS.name} characters.`;
  if (/[<>]/.test(name)) return "Name can't contain < or >.";
  return null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

async function gzip(blob: Blob): Promise<Blob> {
  return new Response(blob.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}

async function gunzipText(buf: ArrayBuffer): Promise<string> {
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
}

function thumbnail(doc: EditorDocument): Promise<Blob> {
  const flat = flattenDocument(doc);
  const scale = Math.min(1, CLOUD_LIMITS.thumbSide / Math.max(doc.width, doc.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(doc.width * scale));
  canvas.height = Math.max(1, Math.round(doc.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(flat, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make a preview."))), "image/jpeg", 0.8),
  );
}

export async function listCloudProjects(): Promise<{ projects: CloudProject[]; limit: number }> {
  const data = await apiFetch<{ projects: CloudProject[]; limit: number }>(BASE);
  return { projects: data.projects, limit: data.limit };
}

/** Create (no `id`) or overwrite (`id`) a cloud project. */
export async function saveCloudProject(
  doc: EditorDocument,
  opts: { name: string; id?: string | null; onProgress?: UploadProgressHandler },
): Promise<CloudProject> {
  const json = await exportDocument({ ...doc, name: opts.name, cloudId: null }, "json");
  const file = await gzip(json);
  if (file.size > CLOUD_LIMITS.fileBytes) {
    throw new Error(
      `This project is ${formatBytes(file.size)} compressed — the cloud limit is ${formatBytes(CLOUD_LIMITS.fileBytes)}. Merge or delete some layers, or export it as a file instead.`,
    );
  }
  const form = new FormData();
  form.append("name", opts.name);
  form.append("file", file, "project.json.gz");
  form.append("thumb", await thumbnail(doc), "thumb.jpg");
  const data = await uploadForm<{ project: CloudProject }>(
    opts.id ? `${BASE}/${encodeURIComponent(opts.id)}` : BASE,
    form,
    { method: opts.id ? "PUT" : "POST", onProgress: opts.onProgress },
  );
  return data.project;
}

export async function fetchCloudProjectText(id: string): Promise<string> {
  return gunzipText(await apiFetchBytes(`${BASE}/${encodeURIComponent(id)}/file`));
}

export async function renameCloudProject(id: string, name: string): Promise<CloudProject> {
  const data = await apiFetch<{ project: CloudProject }>(`${BASE}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
  return data.project;
}

export async function deleteCloudProject(id: string): Promise<void> {
  await apiFetch(`${BASE}/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** Google sign-in reloads the page — stash the open document first so no work is lost. */
export async function signInKeepingWork(doc: EditorDocument | null): Promise<void> {
  if (doc) {
    try {
      const json = await exportDocument(doc, "json");
      await putPendingDoc(await json.text());
    } catch {
      // Signing in still works; the canvas just won't come back.
    }
  }
  try {
    const { useEditorStore } = await import("@/store/useEditorStore");
    const { saveLocalSession } = await import("@/lib/local-session");
    const s = useEditorStore.getState();
    await saveLocalSession(s.documents, s.activeDocumentId);
  } catch {
    /* pending doc still covers the open canvas */
  }
  window.location.href = googleLoginUrl();
}
