import { createApi, type BaseQueryFn } from "@reduxjs/toolkit/query/react";
import { apiFetch, type AuthUser } from "@/lib/api";
import type {
  AdminComment,
  AdminPost,
  AdminUser,
  AdsFilters,
  AdsResponse,
  Contact,
  GamesFilters,
  GamesResponse,
  PlayerDetail,
  PlayersFilters,
  PlayersResponse,
  StatsResponse,
  UsageResponse,
  VisitsResponse,
} from "@/lib/admin-types";

type Args = { url: string; method?: string; body?: unknown };
type ApiError = { status: number; message: string };

/** RTK Query on top of `apiFetch` (X-App-Level, public key, bearer token). */
const baseQuery: BaseQueryFn<Args | string, unknown, ApiError> = async (arg) => {
  const { url, method, body } = typeof arg === "string" ? { url: arg } : arg;
  try {
    const data = await apiFetch(url, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { data };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed";
    const status = Number(/\((\d{3})\)/.exec(message)?.[1] ?? 0);
    return { error: { status, message } };
  }
};

export const adminApi = createApi({
  reducerPath: "adminApi",
  baseQuery,
  tagTypes: ["Session", "Stats", "Visits", "Usage", "Users", "Contacts", "Posts", "Comments", "Ads", "Games"],
  keepUnusedDataFor: 120,
  endpoints: (b) => ({
    /** Signed-in user (any role) — null when signed out. */
    me: b.query<AuthUser | null, void>({
      queryFn: async (_arg, _api, _extra, fetchWithBQ) => {
        const r = await fetchWithBQ("/v1/auth/me");
        return { data: r.error ? null : (r.data as { user: AuthUser }).user };
      },
      providesTags: ["Session"],
    }),
    /** Passes only when the API's admin gate (ADMIN_EMAILS + admin session) accepts us. */
    adminCheck: b.query<boolean, void>({
      queryFn: async (_arg, _api, _extra, fetchWithBQ) => {
        const r = await fetchWithBQ("/v1/admin-dashboard/me");
        return { data: !r.error };
      },
      providesTags: ["Session"],
    }),

    stats: b.query<StatsResponse, void>({ query: () => "/v1/admin-dashboard/stats", providesTags: ["Stats"] }),
    visits: b.query<VisitsResponse, number>({
      query: (days) => `/v1/admin-dashboard/visits?days=${days}`,
      providesTags: ["Visits"],
    }),
    usage: b.query<UsageResponse, { fresh?: number } | void>({
      query: (arg) => (arg?.fresh ? `/v1/admin-dashboard/usage?fresh=1&n=${arg.fresh}` : "/v1/admin-dashboard/usage"),
      providesTags: ["Usage"],
    }),

    users: b.query<AdminUser[], { q: string; role: string }>({
      query: ({ q, role }) => {
        const p = new URLSearchParams();
        if (q.trim()) p.set("q", q.trim());
        if (role) p.set("role", role);
        const qs = p.toString();
        return `/v1/admin-dashboard/users${qs ? `?${qs}` : ""}`;
      },
      transformResponse: (r: { users: AdminUser[] }) => r.users,
      providesTags: ["Users"],
    }),
    setUserDisabled: b.mutation<unknown, { id: string; disabled: boolean }>({
      query: ({ id, disabled }) => ({ url: `/v1/admin-dashboard/users/${encodeURIComponent(id)}`, method: "PATCH", body: { disabled } }),
      invalidatesTags: ["Users", "Stats"],
    }),

    contacts: b.query<Contact[], void>({
      query: () => "/v1/admin-dashboard/contacts",
      transformResponse: (r: { contacts: Contact[] }) => r.contacts,
      providesTags: ["Contacts"],
    }),

    posts: b.query<AdminPost[], void>({
      query: () => "/v1/admin-dashboard/posts",
      transformResponse: (r: { posts: AdminPost[] }) => r.posts,
      providesTags: ["Posts"],
    }),
    comments: b.query<AdminComment[], void>({
      query: () => "/v1/admin-dashboard/comments",
      transformResponse: (r: { comments: AdminComment[] }) => r.comments,
      providesTags: ["Comments"],
    }),
    deletePost: b.mutation<unknown, string>({
      query: (id) => ({ url: `/v1/admin-dashboard/posts/${encodeURIComponent(id)}`, method: "DELETE" }),
      invalidatesTags: ["Posts", "Comments", "Stats"],
    }),
    deleteComment: b.mutation<unknown, string>({
      query: (id) => ({ url: `/v1/admin-dashboard/comments/${encodeURIComponent(id)}`, method: "DELETE" }),
      invalidatesTags: ["Posts", "Comments", "Stats"],
    }),

    ads: b.query<AdsResponse, AdsFilters>({
      query: ({ page, pageSize, q, advertiser, format }) => {
        const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
        if (q.trim()) p.set("q", q.trim());
        if (advertiser) p.set("advertiser", advertiser);
        if (format) p.set("format", format);
        return `/v1/admin-dashboard/ads?${p}`;
      },
      providesTags: ["Ads"],
    }),
    createAd: b.mutation<unknown, Record<string, unknown>>({
      query: (body) => ({ url: "/v1/admin-dashboard/ads", method: "POST", body }),
      invalidatesTags: ["Ads", "Stats"],
    }),
    setAdActive: b.mutation<unknown, { id: string; active: boolean }>({
      query: ({ id, active }) => ({ url: `/v1/admin-dashboard/ads/${encodeURIComponent(id)}`, method: "PATCH", body: { active } }),
      invalidatesTags: ["Ads", "Stats"],
    }),
    deleteAd: b.mutation<unknown, string>({
      query: (id) => ({ url: `/v1/admin-dashboard/ads/${encodeURIComponent(id)}`, method: "DELETE" }),
      invalidatesTags: ["Ads", "Stats"],
    }),

    games: b.query<GamesResponse, GamesFilters>({
      query: ({ page, pageSize, q, mode, status, difficulty }) => {
        const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
        if (q.trim()) p.set("q", q.trim());
        if (mode) p.set("mode", mode);
        if (status) p.set("status", status);
        if (difficulty) p.set("difficulty", difficulty);
        return `/v1/admin-dashboard/games?${p}`;
      },
      providesTags: ["Games"],
    }),
    players: b.query<PlayersResponse, PlayersFilters>({
      query: ({ page, pageSize, q, sort }) => {
        const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sort });
        if (q.trim()) p.set("q", q.trim());
        return `/v1/admin-dashboard/games/players?${p}`;
      },
      providesTags: ["Games"],
    }),
    player: b.query<PlayerDetail, string>({
      query: (id) => `/v1/admin-dashboard/games/players/${encodeURIComponent(id)}`,
      providesTags: ["Games"],
    }),
    deleteGame: b.mutation<unknown, string>({
      query: (id) => ({ url: `/v1/admin-dashboard/games/${encodeURIComponent(id)}`, method: "DELETE" }),
      invalidatesTags: ["Games", "Usage"],
    }),
    bulkDeleteGames: b.mutation<{ deleted: number }, string[]>({
      query: (ids) => ({ url: "/v1/admin-dashboard/games/bulk-delete", method: "POST", body: { ids } }),
      invalidatesTags: ["Games", "Usage"],
    }),
    cleanupGames: b.mutation<
      { matched: number; deleted: number },
      { olderThanDays: number; statuses: string[]; dryRun?: boolean }
    >({
      query: (body) => ({ url: "/v1/admin-dashboard/games/cleanup", method: "POST", body }),
      invalidatesTags: (_r, _e, arg) => (arg.dryRun ? [] : ["Games", "Usage"]),
    }),
  }),
});

export const {
  useGamesQuery,
  usePlayersQuery,
  usePlayerQuery,
  useDeleteGameMutation,
  useBulkDeleteGamesMutation,
  useCleanupGamesMutation,
  useMeQuery,
  useAdminCheckQuery,
  useStatsQuery,
  useVisitsQuery,
  useUsageQuery,
  useUsersQuery,
  useSetUserDisabledMutation,
  useContactsQuery,
  usePostsQuery,
  useCommentsQuery,
  useDeletePostMutation,
  useDeleteCommentMutation,
  useAdsQuery,
  useCreateAdMutation,
  useSetAdActiveMutation,
  useDeleteAdMutation,
} = adminApi;

/** Message from a query / mutation error. */
export function errorMessage(error: unknown): string {
  if (!error) return "";
  if (typeof error === "object" && error && "message" in error) return String((error as ApiError).message);
  return "Request failed";
}
