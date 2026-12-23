"use client";

import Link from "next/link";
import { WithFeedAds } from "@/components/InlineAd";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  apiFetch,
  displayName,
  type SocialAuthor,
  type SocialPost,
} from "@/lib/auth";

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<SocialAuthor | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const data = await apiFetch<{
          user: SocialAuthor;
          posts: SocialPost[];
        }>(`/v1/social/users/${id}/posts`);
        setUser(data.user);
        setPosts(data.posts);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!user) return <p className="muted">Loading…</p>;

  return (
    <div className="stack">
      <Link href="/" className="mono">
        ← Feed
      </Link>
      <header className="card">
        <p className="mono" style={{ marginTop: 0 }}>
          Profile
        </p>
        <h1 style={{ margin: "0.2rem 0" }}>{displayName(user)}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {user.username ? `@${user.username}` : "wpseemol member"}
        </p>
      </header>
      <div className="stack">
        <WithFeedAds
          items={posts}
          every={3}
          getKey={(post) => post.id}
          render={(post) => (
            <article className="card">
              {post.title ? (
                <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.05rem" }}>
                  <Link href={`/post/${post.id}`}>{post.title}</Link>
                </h2>
              ) : null}
              <p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{post.body}</p>
              <div className="post-actions">
                <Link href={`/post/${post.id}`}>
                  {post.likeCount} likes · {post.commentCount} comments
                </Link>
              </div>
            </article>
          )}
        />
        {!posts.length ? <p className="muted">No posts yet.</p> : null}
      </div>
    </div>
  );
}
