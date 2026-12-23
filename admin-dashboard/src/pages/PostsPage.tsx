import { useConfirm } from "@/components/ConfirmDialog";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type AdminPost = {
  id: string;
  title: string | null;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  author: {
    id: string;
    email: string;
    name: string | null;
    username: string | null;
  };
};

type AdminComment = {
  id: string;
  body: string;
  createdAt: string;
  author: { email: string; name: string | null };
  post: { id: string; title: string | null };
};

export function PostsPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [comments, setComments] = useState<AdminComment[]>([]);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [p, c] = await Promise.all([
        apiFetch<{ posts: AdminPost[] }>("/v1/admin/posts"),
        apiFetch<{ comments: AdminComment[] }>("/v1/admin/comments"),
      ]);
      setPosts(p.posts);
      setComments(c.comments);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function deletePost(id: string) {
    if (
      !(await confirm({
        title: "Delete this post?",
        description: "The post and its comments are removed for everyone.",
        confirmLabel: "Delete post",
        danger: true,
      }))
    )
      return;
    try {
      await apiFetch(`/v1/admin/posts/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  async function deleteComment(id: string) {
    if (
      !(await confirm({
        title: "Delete this comment?",
        confirmLabel: "Delete comment",
        danger: true,
      }))
    )
      return;
    try {
      await apiFetch(`/v1/admin/comments/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {confirmDialog}
      {error ? <p className="error">{error}</p> : null}
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: "1.35rem" }}>Social posts</h1>
        <table>
          <thead>
            <tr>
              <th>Author</th>
              <th>Content</th>
              <th>Stats</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {posts.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.author.name || p.author.username || "—"}</strong>
                  <div className="muted">{p.author.email}</div>
                </td>
                <td>
                  {p.title ? <strong>{p.title}</strong> : null}
                  <div className="muted">
                    {p.body.slice(0, 120)}
                    {p.body.length > 120 ? "…" : ""}
                  </div>
                </td>
                <td className="muted">
                  {p.likeCount} likes · {p.commentCount} comments
                </td>
                <td>
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => void deletePost(p.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!posts.length ? <p className="muted">No posts.</p> : null}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0, fontSize: "1.15rem" }}>Comments</h2>
        <table>
          <thead>
            <tr>
              <th>Author</th>
              <th>Comment</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {comments.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.author.name || "—"}</strong>
                  <div className="muted">{c.author.email}</div>
                </td>
                <td>
                  <div className="muted">
                    on {c.post.title || c.post.id.slice(-6)}
                  </div>
                  {c.body}
                </td>
                <td>
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => void deleteComment(c.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!comments.length ? <p className="muted">No comments.</p> : null}
      </div>
    </div>
  );
}
