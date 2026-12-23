import { useEffect, useState } from "react";
import { Heart, MessageCircle, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { timeAgo } from "@/lib/format";
import { useConfirm } from "@/components/ConfirmDialog";
import { ErrorNote, PageHeader } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type AdminPost = {
  id: string;
  title: string | null;
  body: string;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  author: { id: string; email: string; name: string | null; username: string | null };
};

type AdminComment = {
  id: string;
  body: string;
  createdAt: string;
  author: { email: string; name: string | null };
  post: { id: string; title: string | null };
};

function LoadingRows({ cols }: { cols: number }) {
  return Array.from({ length: 5 }, (_, i) => (
    <TableRow key={i}>
      <TableCell colSpan={cols} className="px-4">
        <Skeleton className="h-8 w-full" />
      </TableCell>
    </TableRow>
  ));
}

export function PostsPage() {
  const [confirm, confirmDialog] = useConfirm();
  const [posts, setPosts] = useState<AdminPost[] | null>(null);
  const [comments, setComments] = useState<AdminComment[] | null>(null);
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

  async function remove(kind: "posts" | "comments", id: string) {
    const ok = await confirm(
      kind === "posts"
        ? { title: "Delete this post?", description: "The post and its comments are removed for everyone.", confirmLabel: "Delete post", danger: true }
        : { title: "Delete this comment?", confirmLabel: "Delete comment", danger: true },
    );
    if (!ok) return;
    try {
      await apiFetch(`/v1/admin/${kind}/${id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
    }
  }

  return (
    <>
      {confirmDialog}
      <PageHeader title="Social posts" description="Moderate posts and comments on social.wpseemol.site." />
      <ErrorNote>{error}</ErrorNote>

      <Tabs defaultValue="posts">
        <TabsList>
          <TabsTrigger value="posts">
            Posts {posts ? <Badge variant="secondary">{posts.length}</Badge> : null}
          </TabsTrigger>
          <TabsTrigger value="comments">
            Comments {comments ? <Badge variant="secondary">{comments.length}</Badge> : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="posts">
          <Card className="py-0">
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Author</TableHead>
                    <TableHead>Post</TableHead>
                    <TableHead className="hidden md:table-cell">Activity</TableHead>
                    <TableHead className="w-12 pr-4">
                      <span className="sr-only">Delete</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!posts ? (
                    <LoadingRows cols={4} />
                  ) : (
                    posts.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="pl-4 align-top">
                          <p className="font-medium whitespace-nowrap">{p.author.name || p.author.username || "—"}</p>
                          <p className="text-xs text-muted">{timeAgo(p.createdAt)}</p>
                        </TableCell>
                        <TableCell className="max-w-0 w-full">
                          {p.title ? <p className="truncate font-medium">{p.title}</p> : null}
                          <p className="line-clamp-2 text-xs text-muted">{p.body}</p>
                        </TableCell>
                        <TableCell className="hidden text-xs whitespace-nowrap text-muted md:table-cell">
                          <span className="inline-flex items-center gap-1">
                            <Heart className="size-3.5" /> {p.likeCount}
                          </span>
                          <span className="ml-3 inline-flex items-center gap-1">
                            <MessageCircle className="size-3.5" /> {p.commentCount}
                          </span>
                        </TableCell>
                        <TableCell className="pr-4">
                          <Button variant="ghost" size="icon-sm" className="text-danger" onClick={() => void remove("posts", p.id)}>
                            <Trash2 />
                            <span className="sr-only">Delete post</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {posts && !posts.length ? <p className="py-10 text-center text-sm text-muted">No posts.</p> : null}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comments">
          <Card className="py-0">
            <CardContent className="px-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4">Author</TableHead>
                    <TableHead>Comment</TableHead>
                    <TableHead className="w-12 pr-4">
                      <span className="sr-only">Delete</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!comments ? (
                    <LoadingRows cols={3} />
                  ) : (
                    comments.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="pl-4 align-top">
                          <p className="font-medium whitespace-nowrap">{c.author.name || "—"}</p>
                          <p className="text-xs text-muted">{timeAgo(c.createdAt)}</p>
                        </TableCell>
                        <TableCell className="max-w-0 w-full">
                          <p className="truncate text-xs text-muted">on “{c.post.title || `post ${c.post.id.slice(-6)}`}”</p>
                          <p className="line-clamp-2">{c.body}</p>
                        </TableCell>
                        <TableCell className="pr-4">
                          <Button variant="ghost" size="icon-sm" className="text-danger" onClick={() => void remove("comments", c.id)}>
                            <Trash2 />
                            <span className="sr-only">Delete comment</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              {comments && !comments.length ? <p className="py-10 text-center text-sm text-muted">No comments.</p> : null}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
