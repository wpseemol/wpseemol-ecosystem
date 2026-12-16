/**
 * Optional Resend email. Without RESEND_API_KEY, logs the link (dev-friendly).
 */
export async function sendInviteEmail(opts: {
  to: string;
  fromName: string;
  inviteUrl: string;
}): Promise<{ ok: boolean; logged?: boolean }> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.INVITE_FROM_EMAIL?.trim() ||
    process.env.CONTACT_FROM_EMAIL?.trim() ||
    "onboarding@resend.dev";

  if (!key) {
    console.info(
      `[mail] RESEND_API_KEY unset — invite for ${opts.to}: ${opts.inviteUrl}`,
    );
    return { ok: true, logged: true };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [opts.to],
      subject: `${opts.fromName} invited you to play Tic-Tac-Toe`,
      html: `<p><strong>${opts.fromName}</strong> invited you to play Tic-Tac-Toe on wpseemol.</p>
<p><a href="${opts.inviteUrl}">Accept & play</a></p>
<p>If you do not have an account yet, sign in with Google after opening the link.</p>`,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    console.error("[mail] Resend failed:", text);
    return { ok: false };
  }
  return { ok: true };
}
