import "server-only";

type Email = { to: string; subject: string; text: string };

/**
 * Kirim email transaksional lewat Resend. Kalau RESEND_API_KEY kosong (development),
 * email dicetak ke konsol server supaya link verifikasi tetap bisa dibuka.
 */
export async function sendEmail({ to, subject, text }: Email): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    console.info(`\n[email dev] ke: ${to}\nsubjek: ${subject}\n\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!res.ok) throw new Error(`Resend gagal mengirim email (${res.status})`);
}
