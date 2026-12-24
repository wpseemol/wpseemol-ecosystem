"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CLOUD_LIMITS,
  cleanProjectName,
  deleteCloudProject,
  fetchCloudProjectText,
  formatBytes,
  listCloudProjects,
  projectNameError,
  renameCloudProject,
  saveCloudProject,
  signInKeepingWork,
  type CloudProject,
} from "@/lib/sketch-cloud";
import type { UploadProgress } from "@/lib/upload-with-progress";
import { useEditorStore } from "@/store/useEditorStore";

const btn =
  "rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-body transition hover:border-brand hover:bg-brand/10 disabled:opacity-50";
const primaryBtn =
  "rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:opacity-50";

export function CloudProjectsDialog() {
  const mode = useEditorStore((s) => s.cloudDialog);
  const setMode = useEditorStore((s) => s.setCloudDialog);
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);

  const open = mode !== null;
  const title = mode === "save" ? "Save to cloud" : "My cloud projects";

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v && !busy) setMode(null);
      }}
    >
      <DialogContent
        size={mode === "open" ? "lg" : "sm"}
        onEscapeKeyDown={(e) => busy && e.preventDefault()}
        onInteractOutside={(e) => busy && e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {mode === "save"
              ? "Keep this project in your account and open it again on any device."
              : "Projects you saved with your Google account."}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <DialogBody>
            <p className="py-6 text-center text-sm text-body">Checking your account…</p>
          </DialogBody>
        ) : !user ? (
          <SignInPrompt />
        ) : mode === "save" ? (
          <SavePanel onBusy={setBusy} onDone={() => setMode(null)} />
        ) : mode === "open" ? (
          <OpenPanel onBusy={setBusy} onDone={() => setMode(null)} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SignInPrompt() {
  const activeDocument = useEditorStore((s) => s.activeDocument);
  const [going, setGoing] = useState(false);
  return (
    <>
      <DialogBody>
        <p className="text-sm text-body">
          Sign in with Google to save projects to your account. Editing and exporting files work
          without an account.
        </p>
        <p className="mt-3 text-sm text-body">
          Your open canvas is kept while you sign in and comes back afterwards.
        </p>
      </DialogBody>
      <DialogFooter>
        <button
          type="button"
          className={primaryBtn}
          disabled={going}
          onClick={() => {
            setGoing(true);
            void signInKeepingWork(activeDocument());
          }}
        >
          {going ? "Opening Google…" : "Sign in with Google"}
        </button>
      </DialogFooter>
    </>
  );
}

function progressText(p: UploadProgress | null): string {
  if (!p) return "Preparing…";
  if (p.total && p.loaded >= p.total) return "Finishing up…";
  const pct = p.total ? Math.round((p.loaded / p.total) * 100) : 0;
  return `Uploading… ${pct}% · ${formatBytes(p.loaded)} of ${formatBytes(p.total)} sent`;
}

function SavePanel({ onBusy, onDone }: { onBusy: (v: boolean) => void; onDone: () => void }) {
  const doc = useEditorStore((s) => s.documents.find((d) => d.id === s.activeDocumentId) ?? null);
  const setDocumentCloud = useEditorStore((s) => s.setDocumentCloud);
  const [name, setName] = useState(doc?.name ?? "Untitled");
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);

  if (!doc) {
    return (
      <DialogBody>
        <p className="py-6 text-center text-sm text-body">Open or create a project first.</p>
      </DialogBody>
    );
  }

  const save = async (asNew: boolean) => {
    const problem = projectNameError(name);
    setNameError(problem);
    if (problem) return;
    const clean = cleanProjectName(name);
    setError(null);
    setSaving(true);
    setProgress(null);
    onBusy(true);
    try {
      const project = await saveCloudProject(doc, {
        name: clean,
        id: asNew ? null : doc.cloudId,
        onProgress: setProgress,
      });
      setDocumentCloud(doc.id, project.id, project.name);
      onBusy(false);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the project.");
      onBusy(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogBody>
        <form
          id="cloud-save-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save(false);
          }}
        >
          <label htmlFor="cloud-name" className="text-xs font-semibold text-body">
            Project name
          </label>
          <input
            id="cloud-name"
            value={name}
            maxLength={CLOUD_LIMITS.name}
            disabled={saving}
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "cloud-name-error" : undefined}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-body outline-none focus:border-brand"
          />
          {nameError && (
            <p id="cloud-name-error" role="alert" className="mt-1 text-xs text-red-500">
              {nameError}
            </p>
          )}
          <p className="mt-3 text-xs text-body">
            {doc.width} × {doc.height} px · {doc.layers.length} layer{doc.layers.length === 1 ? "" : "s"}
            {doc.cloudId ? " · saved in your cloud" : ""}
          </p>
        </form>
        {saving && (
          <div className="mt-4 rounded-lg border border-line bg-surface p-3" aria-live="polite">
            <p className="text-xs font-semibold text-body">{progressText(progress)}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{
                  width: `${progress?.total ? Math.round((progress.loaded / progress.total) * 100) : 5}%`,
                }}
              />
            </div>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-body">
            {error}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        {doc.cloudId && (
          <button type="button" className={btn} disabled={saving} onClick={() => void save(true)}>
            Save as new copy
          </button>
        )}
        <button type="submit" form="cloud-save-form" className={primaryBtn} disabled={saving}>
          {saving ? "Saving…" : doc.cloudId ? "Save changes" : "Save to cloud"}
        </button>
      </DialogFooter>
    </>
  );
}

function OpenPanel({ onBusy, onDone }: { onBusy: (v: boolean) => void; onDone: () => void }) {
  const openProjectText = useEditorStore((s) => s.openProjectText);
  const [projects, setProjects] = useState<CloudProject[] | null>(null);
  const [limit, setLimit] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string; error: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listCloudProjects().then(
      (data) => {
        if (cancelled) return;
        setProjects(data.projects);
        setLimit(data.limit);
      },
      (e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load your projects.");
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const run = async (id: string, fn: () => Promise<void>) => {
    setError(null);
    setWorking(id);
    onBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setWorking(null);
      onBusy(false);
    }
  };

  const openProject = (p: CloudProject) =>
    run(p.id, async () => {
      const text = await fetchCloudProjectText(p.id);
      await openProjectText(text, { name: p.name, cloudId: p.id });
      onDone();
    });

  const saveRename = () => {
    if (!renaming) return;
    const problem = projectNameError(renaming.name);
    if (problem) {
      setRenaming({ ...renaming, error: problem });
      return;
    }
    const { id, name } = renaming;
    void run(id, async () => {
      const updated = await renameCloudProject(id, cleanProjectName(name));
      setProjects((list) => list?.map((p) => (p.id === id ? updated : p)) ?? null);
      setRenaming(null);
    });
  };

  return (
    <>
      <DialogBody>
        {error && (
          <p role="alert" className="mb-3 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-body">
            {error}
          </p>
        )}
        {projects === null ? (
          <p className="py-8 text-center text-sm text-body">Loading your projects…</p>
        ) : projects.length === 0 ? (
          <p className="py-8 text-center text-sm text-body">
            No cloud projects yet. Use File → Save to Cloud in the editor to keep one here.
          </p>
        ) : (
          <>
            <p className="mb-3 text-xs text-body">
              {projects.length} of {limit} projects
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {projects.map((p) => (
                <li key={p.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                  <div className="flex h-32 items-center justify-center bg-ink/40 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.thumbUrl}
                      alt=""
                      loading="lazy"
                      className="max-h-full max-w-full rounded border border-line object-contain"
                    />
                  </div>
                  <div className="p-3">
                    {renaming?.id === p.id ? (
                      <form
                        noValidate
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveRename();
                        }}
                      >
                        <input
                          autoFocus
                          aria-label="New project name"
                          value={renaming.name}
                          maxLength={CLOUD_LIMITS.name}
                          aria-invalid={renaming.error ? true : undefined}
                          aria-describedby={renaming.error ? `rename-error-${p.id}` : undefined}
                          onChange={(e) => setRenaming({ ...renaming, name: e.target.value, error: null })}
                          className="w-full rounded-lg border border-line bg-elev px-2 py-1.5 text-sm text-body outline-none focus:border-brand"
                        />
                        {renaming.error && (
                          <p id={`rename-error-${p.id}`} role="alert" className="mt-1 text-xs text-red-500">
                            {renaming.error}
                          </p>
                        )}
                        <div className="mt-2 flex gap-2">
                          <button type="submit" className={btn} disabled={working === p.id}>
                            Save name
                          </button>
                          <button type="button" className={btn} onClick={() => setRenaming(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="truncate text-sm font-semibold text-body" title={p.name}>
                          {p.name}
                        </p>
                        <p className="mt-0.5 text-xs text-body">
                          {p.width} × {p.height} · {formatBytes(p.bytes)} ·{" "}
                          {new Date(p.updatedAt).toLocaleDateString()}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
                            disabled={working !== null}
                            onClick={() => void openProject(p)}
                          >
                            {working === p.id ? "Opening…" : "Open"}
                          </button>
                          <button
                            type="button"
                            className={btn}
                            disabled={working !== null}
                            onClick={() => setRenaming({ id: p.id, name: p.name, error: null })}
                          >
                            Rename
                          </button>
                          {confirmDelete === p.id ? (
                            <button
                              type="button"
                              className="rounded-full border border-red-500 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-500 disabled:opacity-50"
                              disabled={working !== null}
                              onClick={() =>
                                void run(p.id, async () => {
                                  await deleteCloudProject(p.id);
                                  setProjects((list) => list?.filter((x) => x.id !== p.id) ?? null);
                                  setConfirmDelete(null);
                                })
                              }
                            >
                              Delete for good?
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={btn}
                              disabled={working !== null}
                              onClick={() => setConfirmDelete(p.id)}
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </DialogBody>
      <DialogFooter>
        <button type="button" className={btn} onClick={onDone} disabled={working !== null}>
          Close
        </button>
      </DialogFooter>
    </>
  );
}
