function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** One line, no control chars — safe for a mail subject. */
function headerText(value: string, max = 80): string {
  return value.replace(/[\u0000-\u001F\u007F]+/g, " ").trim().slice(0, max);
}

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

  const name = headerText(opts.fromName) || "A wpseemol player";
  if (!/^https?:\/\//i.test(opts.inviteUrl)) return { ok: false };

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
      subject: `${name} invited you to play Tic-Tac-Toe`,
      html: `<p><strong>${escapeHtml(name)}</strong> invited you to play Tic-Tac-Toe on wpseemol.</p>
<p><a href="${escapeHtml(opts.inviteUrl)}">Accept &amp; play</a></p>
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
