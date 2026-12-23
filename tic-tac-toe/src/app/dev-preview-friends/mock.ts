"use client";

const now = Date.now();
const u = (id: string, n: string, img: string | null, un: string | null = null) => ({
  id,
  name: n,
  firstName: n.split(" ")[0],
  middleName: null,
  lastName: n.split(" ")[1] || null,
  username: un,
  role: "user",
  image: img,
  googleImageUrl: img,
  imageUrl: null,
  createdAt: "2026-01-02T00:00:00Z",
});
const pic = (i: number) => `https://i.pravatar.cc/400?img=${i}`;
const me = {
  ...u("me1", "Seemol Chakroborti", pic(12), "wpseemol"),
  email: "me@example.test",
  emailPublic: false,
  phone: "+8801712345678",
  phonePublic: true,
  birthDate: "1998-04-21",
  birthDatePublic: false,
};
const people = [
  u("p1", "Sujon Mondal", pic(13)),
  u("p2", "Himangshu Mondal", pic(14)),
  u("p3", "Biplob Rain", pic(15)),
  u("p4", "Debashis Gain", null),
  u("p5", "Shahin Alam", pic(33)),
  u("p6", "Rupa Akter", pic(47)),
  u("p7", "Nadia Islam", pic(45)),
  u("p8", "Arif Hasan", null, "arif_h"),
  u("p9", "Tania Sultana", pic(44)),
  u("p10", "Rakib Khan", pic(59)),
];
const f = [u("f1", "Rahim Uddin", pic(51)), u("f2", "Karim Sheikh", pic(52)), u("f3", "Mitu Das", pic(48))];
const counts = [50, 1, 23, 25, 3, 12, 0, 0, 7, 2];
const sug = people.map((p, i) => ({ user: p, mutualCount: counts[i], mutualPreview: counts[i] ? f.slice(0, Math.min(3, counts[i])) : [] }));

const R = (b: object) =>
  new Response(JSON.stringify({ ok: true, ...b }), { status: 200, headers: { "Content-Type": "application/json" } });

if (typeof window !== "undefined" && !(window as { __mocked?: boolean }).__mocked) {
  (window as { __mocked?: boolean }).__mocked = true;
  const orig = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes("/v1/")) return orig(input, init);
    if (url.includes("/v1/auth/me")) return R({ user: me, level: "tictactoe" });
    if (url.includes("/friends/suggestions")) return R({ suggestions: sug });
    if (url.includes("/notifications/read")) return R({ marked: 2 });
    if (url.includes("/notifications"))
      return R({
        unread: 2,
        notifications: [
          { id: "n1", type: "friend_request", readAt: null, createdAt: new Date(now - 5 * 60e3).toISOString(), actor: people[5], friendship: { id: "fr1", status: "pending", direction: "incoming" } },
          { id: "n2", type: "friend_accepted", readAt: null, createdAt: new Date(now - 3 * 3600e3).toISOString(), actor: f[0], friendship: { id: "fr2", status: "accepted", direction: "outgoing" } },
          { id: "n3", type: "friend_request", readAt: "2026-12-20T00:00:00Z", createdAt: new Date(now - 2 * 864e5).toISOString(), actor: f[2], friendship: { id: "fr3", status: "accepted", direction: "incoming" } },
        ],
      });
    if (/\/v1\/tictactoe\/users\/p\d+/.test(url))
      return R({
        profile: { ...people[0], email: null, phone: "+8801911222333", birthDate: "2000-08-15", joinedAt: "2026-03-01T00:00:00Z" },
        friendCount: 184,
        mutualCount: 50,
        mutualPreview: f,
        friendship: null,
        isMe: false,
      });
    if (url.includes("/v1/tictactoe/friends"))
      return R({
        friends: [
          { id: "fr1", status: "pending", direction: "incoming", user: people[5] },
          ...f.map((x, i) => ({ id: `a${i}`, status: "accepted", direction: "outgoing", user: x })),
        ],
      });
    return R({});
  };
}

export {};
