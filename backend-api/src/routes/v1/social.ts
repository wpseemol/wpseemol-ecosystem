import { Router } from "express";
import { z } from "zod";
import { prisma } from "@/db";
import { httpUrl, ID_RE, optionalSafeText, rejectBadId, safeText } from "@/lib/validation";
import { requireAppLevel } from "@/middleware/app-level";
import { requireAuth, type AuthedRequest } from "@/middleware/auth";
import { rateLimit } from "@/middleware/rate-limit";

const socialRouter: Router = Router();
socialRouter.use(requireAppLevel("social"));
socialRouter.param("id", rejectBadId);

const postLimit = rateLimit({ name: "social-post", windowMs: 10 * 60_000, max: 20 });
const commentLimit = rateLimit({ name: "social-comment", windowMs: 10 * 60_000, max: 60 });
const likeLimit = rateLimit({ name: "social-like", windowMs: 10 * 60_000, max: 300 });

function paramId(value: string | string[]): string {
  return Array.isArray(value) ? value[0] : value;
}

/** Public author card — never email. */
const authorSelect = {
  id: true,
  name: true,
  username: true,
  imageUrl: true,
  googleImageUrl: true,
} as const;

function mapAuthor(u: {
  id: string;
  name: string | null;
  username: string | null;
  imageUrl: string | null;
  googleImageUrl: string | null;
}) {
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    image: u.imageUrl || u.googleImageUrl || null,
  };
}

async function serializePost(
  postId: string,
  viewerId?: string | null,
) {
  const post = await prisma.socialPost.findUnique({
    where: { id: postId },
    include: {
      author: { select: authorSelect },
      _count: { select: { likes: true, comments: true } },
      likes: viewerId
        ? { where: { userId: viewerId }, select: { id: true }, take: 1 }
        : false,
    },
  });
  if (!post) return null;
  return {
    id: post.id,
    title: post.title,
    body: post.body,
    imageUrl: post.imageUrl,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: mapAuthor(post.author),
    likeCount: post._count.likes,
    commentCount: post._count.comments,
    likedByMe: Array.isArray(post.likes) ? post.likes.length > 0 : false,
  };
}

const createPostSchema = z.object({
  body: safeText("Post", 8000, { multiline: true }),
  title: optionalSafeText("Title", 200),
  imageUrl: z.union([httpUrl(2000), z.literal(""), z.null()]).optional(),
});

const commentSchema = z.object({
  body: safeText("Comment", 2000, { multiline: true }),
});

/** GET /v1/social/posts — public feed */
socialRouter.get("/posts", async (req, res) => {
  try {
    const cursor =
      typeof req.query.cursor === "string" && ID_RE.test(req.query.cursor)
        ? req.query.cursor
        : undefined;
    const take = Math.min(
      Math.max(1, Math.floor(Number(req.query.limit)) || 20),
      50,
    );
    const viewerId = (req as AuthedRequest).auth?.user.id;

    const rows = await prisma.socialPost.findMany({
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      orderBy: { createdAt: "desc" },
      include: {
        author: { select: authorSelect },
        _count: { select: { likes: true, comments: true } },
        likes: viewerId
          ? { where: { userId: viewerId }, select: { id: true }, take: 1 }
          : false,
      },
    });

    const hasMore = rows.length > take;
    const page = hasMore ? rows.slice(0, take) : rows;
    res.json({
      ok: true,
      posts: page.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        imageUrl: p.imageUrl,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        author: mapAuthor(p.author),
        likeCount: p._count.likes,
        commentCount: p._count.comments,
        likedByMe: Array.isArray(p.likes) ? p.likes.length > 0 : false,
      })),
      nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    });
  } catch (err) {
    console.error("[social/posts]", err);
    res.status(500).json({ ok: false, error: "Could not load feed." });
  }
});

/** GET /v1/social/posts/:id */
socialRouter.get("/posts/:id", async (req, res) => {
  try {
    const viewerId = (req as AuthedRequest).auth?.user.id;
    const post = await serializePost(paramId(req.params.id), viewerId);
    if (!post) {
      res.status(404).json({ ok: false, error: "Post not found." });
      return;
    }
    res.json({ ok: true, post });
  } catch (err) {
    console.error("[social/posts/:id]", err);
    res.status(500).json({ ok: false, error: "Could not load post." });
  }
});

/** POST /v1/social/posts */
socialRouter.post("/posts", requireAuth, postLimit, async (req: AuthedRequest, res) => {
  try {
    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid post.",
        issues: parsed.error.flatten().fieldErrors,
      });
      return;
    }
    const userId = req.auth!.user.id;
    const created = await prisma.socialPost.create({
      data: {
        authorId: userId,
        body: parsed.data.body,
        title: parsed.data.title || null,
        imageUrl: parsed.data.imageUrl || null,
      },
    });
    const post = await serializePost(created.id, userId);
    res.status(201).json({ ok: true, post });
  } catch (err) {
    console.error("[social/posts POST]", err);
    res.status(500).json({ ok: false, error: "Could not create post." });
  }
});

/** POST /v1/social/posts/:id/like */
socialRouter.post(
  "/posts/:id/like",
  requireAuth,
  likeLimit,
  async (req: AuthedRequest, res) => {
    try {
      const postId = paramId(req.params.id);
      const userId = req.auth!.user.id;
      const exists = await prisma.socialPost.findUnique({
        where: { id: postId },
        select: { id: true },
      });
      if (!exists) {
        res.status(404).json({ ok: false, error: "Post not found." });
        return;
      }
      await prisma.socialLike.upsert({
        where: { postId_userId: { postId, userId } },
        create: { postId, userId },
        update: {},
      });
      const post = await serializePost(postId, userId);
      res.json({ ok: true, post });
    } catch (err) {
      console.error("[social/like]", err);
      res.status(500).json({ ok: false, error: "Could not like post." });
    }
  },
);

/** DELETE /v1/social/posts/:id/like */
socialRouter.delete(
  "/posts/:id/like",
  requireAuth,
  likeLimit,
  async (req: AuthedRequest, res) => {
    try {
      const postId = paramId(req.params.id);
      const userId = req.auth!.user.id;
      await prisma.socialLike.deleteMany({ where: { postId, userId } });
      const post = await serializePost(postId, userId);
      if (!post) {
        res.status(404).json({ ok: false, error: "Post not found." });
        return;
      }
      res.json({ ok: true, post });
    } catch (err) {
      console.error("[social/unlike]", err);
      res.status(500).json({ ok: false, error: "Could not unlike post." });
    }
  },
);

/** GET /v1/social/posts/:id/comments */
socialRouter.get("/posts/:id/comments", async (req, res) => {
  try {
    const postId = paramId(req.params.id);
    const comments = await prisma.socialComment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: { author: { select: authorSelect } },
    });
    res.json({
      ok: true,
      comments: comments.map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.createdAt,
        author: mapAuthor(c.author),
      })),
    });
  } catch (err) {
    console.error("[social/comments]", err);
    res.status(500).json({ ok: false, error: "Could not load comments." });
  }
});

/** POST /v1/social/posts/:id/comments */
socialRouter.post(
  "/posts/:id/comments",
  requireAuth,
  commentLimit,
  async (req: AuthedRequest, res) => {
    try {
      const parsed = commentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message || "Invalid comment.",
        });
        return;
      }
      const postId = paramId(req.params.id);
      const exists = await prisma.socialPost.findUnique({
        where: { id: postId },
        select: { id: true },
      });
      if (!exists) {
        res.status(404).json({ ok: false, error: "Post not found." });
        return;
      }
      const comment = await prisma.socialComment.create({
        data: {
          postId,
          authorId: req.auth!.user.id,
          body: parsed.data.body,
        },
        include: { author: { select: authorSelect } },
      });
      res.status(201).json({
        ok: true,
        comment: {
          id: comment.id,
          body: comment.body,
          createdAt: comment.createdAt,
          author: mapAuthor(comment.author),
        },
      });
    } catch (err) {
      console.error("[social/comments POST]", err);
      res.status(500).json({ ok: false, error: "Could not comment." });
    }
  },
);

/** GET /v1/social/users/:id/posts */
socialRouter.get("/users/:id/posts", async (req, res) => {
  try {
    const authorId = paramId(req.params.id);
    const viewerId = (req as AuthedRequest).auth?.user.id;
    const user = await prisma.user.findUnique({
      where: { id: authorId },
      select: authorSelect,
    });
    if (!user) {
      res.status(404).json({ ok: false, error: "User not found." });
      return;
    }
    const rows = await prisma.socialPost.findMany({
      where: { authorId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        author: { select: authorSelect },
        _count: { select: { likes: true, comments: true } },
        likes: viewerId
          ? { where: { userId: viewerId }, select: { id: true }, take: 1 }
          : false,
      },
    });
    res.json({
      ok: true,
      user: mapAuthor(user),
      posts: rows.map((p) => ({
        id: p.id,
        title: p.title,
        body: p.body,
        imageUrl: p.imageUrl,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        author: mapAuthor(p.author),
        likeCount: p._count.likes,
        commentCount: p._count.comments,
        likedByMe: Array.isArray(p.likes) ? p.likes.length > 0 : false,
      })),
    });
  } catch (err) {
    console.error("[social/users/:id/posts]", err);
    res.status(500).json({ ok: false, error: "Could not load profile." });
  }
});

export default socialRouter;
