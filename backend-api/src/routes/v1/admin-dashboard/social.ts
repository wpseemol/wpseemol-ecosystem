import { Router } from "express";
import { prisma } from "@/db";
import { ID_RE, rejectBadId } from "@/lib/validation";
import { paramId } from "@/routes/v1/admin-dashboard/params";

const router: Router = Router();
router.param("id", rejectBadId);

/** GET /v1/admin-dashboard/posts */
router.get("/posts", async (_req, res) => {
  try {
    const posts = await prisma.socialPost.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: {
          select: { id: true, email: true, name: true, username: true },
        },
        _count: { select: { likes: true, comments: true } },
      },
    });
    res.json({
      ok: true,
      posts: posts.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        imageUrl: p.imageUrl,
        createdAt: p.createdAt,
        author: p.author,
        likeCount: p._count.likes,
        commentCount: p._count.comments,
      })),
    });
  } catch (err) {
    console.error("[admin/posts]", err);
    res.status(500).json({ ok: false, error: "Could not list posts." });
  }
});

/** DELETE /v1/admin-dashboard/posts/:id */
router.delete("/posts/:id", async (req, res) => {
  try {
    const { count } = await prisma.socialPost.deleteMany({ where: { id: paramId(req.params.id) } });
    if (!count) {
      res.status(404).json({ ok: false, error: "Post not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin/posts DELETE]", err);
    res.status(500).json({ ok: false, error: "Could not delete post." });
  }
});

/** DELETE /v1/admin-dashboard/comments/:id */
router.delete("/comments/:id", async (req, res) => {
  try {
    const { count } = await prisma.socialComment.deleteMany({
      where: { id: paramId(req.params.id) },
    });
    if (!count) {
      res.status(404).json({ ok: false, error: "Comment not found." });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error("[admin/comments DELETE]", err);
    res.status(500).json({ ok: false, error: "Could not delete comment." });
  }
});

/** GET /v1/admin-dashboard/comments?postId= */
router.get("/comments", async (req, res) => {
  try {
    const postId =
      typeof req.query.postId === "string" && ID_RE.test(req.query.postId)
        ? req.query.postId
        : undefined;
    const comments = await prisma.socialComment.findMany({
      where: postId ? { postId } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        author: {
          select: { id: true, email: true, name: true, username: true },
        },
        post: { select: { id: true, title: true } },
      },
    });
    res.json({ ok: true, comments });
  } catch (err) {
    console.error("[admin/comments]", err);
    res.status(500).json({ ok: false, error: "Could not list comments." });
  }
});

export default router;
