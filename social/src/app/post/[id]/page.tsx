"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  displayName,
  googleLoginUrl,
  type SocialComment,
  type SocialPost,
} from "@/lib/auth";

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [post, setPost] = useState<SocialPost | null>(null);
  const [comments, setComments] = useState<SocialComment[]>([]);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([
      apiFetch<{ post: SocialPost }>(`/v1/social/posts/${id}`),
      apiFetch<{ comments: SocialComment[] }>(
        `/v1/social/posts/${id}/comments`,
      ),
    ]);
    setPost(p.post);
    setComments(c.comments);
  }, [id]);

  useEffect(() => {
    void load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, [load]);

  async function submitComment() {
    if (!user) {
      window.location.href = googleLoginUrl();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await apiFetch(`/v1/social/posts/${id}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: body.trim() }),
      });
      setBody("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Comment failed");
    } finally {
      setBusy(false);
    }
  }

  if (!post && !error) {
    return <p className="muted">Loading…</p>;
  }

  if (!post) {
    return <p className="error">{error || "Not found"}</p>;
  }

  return (
    <div className="stack">
      <Link href="/" className="mono">
        ← Feed
      </Link>
      <article className="card">
        <div className="post-meta">
          <Link href={`/u/${post.author.id}`}>
            <strong>{displayName(post.author)}</strong>
          </Link>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            {new Date(post.createdAt).toLocaleString()}
          </span>
        </div>
        {post.title ? (
          <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.4rem" }}>
            {post.title}
          </h1>
        ) : null}
        <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>
          {post.body}
        </p>
      </article>

      {error ? <p className="error">{error}</p> : null}

      <section className="card composer">
        <p className="mono" style={{ marginTop: 0 }}>
          Comments
        </p>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={user ? "Add a comment…" : "Sign in to comment"}
          maxLength={2000}
          disabled={!user}
        />
        <div style={{ marginTop: "0.75rem" }}>
          <button
            type="button"
            className="btn"
            disabled={busy || !user || body.trim().length < 1}
            onClick={() => void submitComment()}
          >
            {busy ? "Sending…" : "Comment"}
          </button>
        </div>
      </section>

      <div className="stack">
        {comments.map((c) => (
          <div key={c.id} className="card">
            <div className="post-meta">
              <Link href={`/u/${c.author.id}`}>
                <strong>{displayName(c.author)}</strong>
              </Link>
              <span className="muted" style={{ fontSize: "0.8rem" }}>
                {new Date(c.createdAt).toLocaleString()}
              </span>
            </div>
            <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{c.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
