"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  apiFetch,
  displayName,
  googleLoginUrl,
  type SocialPost,
} from "@/lib/auth";

export default function FeedPage() {
  const { user, loading } = useAuth();
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await apiFetch<{ posts: SocialPost[] }>("/v1/social/posts");
    setPosts(data.posts);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      setError(e instanceof Error ? e.message : "Failed to load"),
    );
  }, [load]);

  async function publish() {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await apiFetch("/v1/social/posts", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim() || null,
          body: body.trim(),
        }),
      });
      setTitle("");
      setBody("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not post");
    } finally {
      setBusy(false);
    }
  }

  async function toggleLike(post: SocialPost) {
    if (!user) {
      window.location.href = googleLoginUrl();
      return;
    }
    try {
      const data = await apiFetch<{ post: SocialPost }>(
        `/v1/social/posts/${post.id}/like`,
        { method: post.likedByMe ? "DELETE" : "POST" },
      );
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? data.post : p)),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Like failed");
    }
  }

  return (
    <div className="stack">
      <div>
        <p className="mono">Feed</p>
        <h1 style={{ margin: "0.25rem 0 0", letterSpacing: "-0.03em" }}>
          What&apos;s happening
        </h1>
        <p className="muted" style={{ marginTop: "0.4rem", fontSize: "0.95rem" }}>
          Simple posts for now. Chat and calls with friends come later.
        </p>
      </div>

      {error ? <p className="error">{error}</p> : null}

      {!loading && !user ? (
        <div className="card">
          <p className="muted">Sign in with Google to post.</p>
          <p style={{ marginTop: "0.75rem" }}>
            <a className="btn" href={googleLoginUrl()}>
              Sign in
            </a>
          </p>
        </div>
      ) : null}

      {user ? (
        <div className="card composer">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional)"
            maxLength={200}
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write something…"
            maxLength={8000}
          />
          <div style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              className="btn"
              disabled={busy || body.trim().length < 1}
              onClick={() => void publish()}
            >
              {busy ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      ) : null}

      <div className="stack">
        {posts.map((post) => (
          <article key={post.id} className="card">
            <div className="post-meta">
              <Link href={`/u/${post.author.id}`}>
                <strong>{displayName(post.author)}</strong>
              </Link>
              <span className="muted" style={{ fontSize: "0.8rem" }}>
                {new Date(post.createdAt).toLocaleString()}
              </span>
            </div>
            {post.title ? (
              <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.1rem" }}>
                <Link href={`/post/${post.id}`}>{post.title}</Link>
              </h2>
            ) : null}
            <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
              {post.body}
            </p>
            {post.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.imageUrl}
                alt=""
                style={{
                  display: "block",
                  width: "100%",
                  marginTop: "0.75rem",
                  borderRadius: 10,
                }}
              />
            ) : null}
            <div className="post-actions">
              <button
                type="button"
                className={post.likedByMe ? "active" : ""}
                onClick={() => void toggleLike(post)}
              >
                {post.likedByMe ? "Liked" : "Like"} · {post.likeCount}
              </button>
              <Link href={`/post/${post.id}`}>
                Comments · {post.commentCount}
              </Link>
            </div>
          </article>
        ))}
        {!posts.length && !error ? (
          <p className="muted">No posts yet. Be the first.</p>
        ) : null}
      </div>
    </div>
  );
}
