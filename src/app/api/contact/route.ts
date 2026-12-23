/**
 * Sends the contact form by e-mail through Resend (https://resend.com).
 * Needs three environment variables; see README, "Contact form".
 * `sent: true` is only ever returned once Resend has accepted the message.
 */
const LIMITS = { name: 100, email: 200, subject: 200, message: 5000 } as const;
type Field = keyof typeof LIMITS;

const fail = (status: number, error: string) => Response.json({ sent: false, error }, { status });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail(400, "The message could not be read.");
  }
  if (!body || typeof body !== "object") return fail(400, "The message could not be read.");

  const fields = {} as Record<Field, string>;
  for (const key of Object.keys(LIMITS) as Field[]) {
    const value = typeof body[key] === "string" ? (body[key] as string).trim() : "";
    if (value.length > LIMITS[key]) return fail(400, `The ${key} is too long (${LIMITS[key]} characters at most).`);
    fields[key] = value;
  }
  if (!fields.name || !fields.message) return fail(400, "Please fill in your name and a message.");
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(fields.email)) {
    return fail(400, "Please check your e-mail address.");
  }
  if (body.website) return fail(400, "The message was not sent.");

  const { RESEND_API_KEY, CONTACT_TO_EMAIL, CONTACT_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !CONTACT_TO_EMAIL || !CONTACT_FROM_EMAIL) {
    console.error("Contact form: RESEND_API_KEY, CONTACT_TO_EMAIL or CONTACT_FROM_EMAIL is not set.");
    return fail(503, "This form isn't switched on yet, so your message was not sent. Please use the e-mail link instead.");
  }

  const oneLine = (text: string) => text.replace(/[\r\n]+/g, " ");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: CONTACT_FROM_EMAIL,
        to: [CONTACT_TO_EMAIL],
        reply_to: fields.email,
        subject: oneLine(`Portfolio: ${fields.subject || `message from ${fields.name}`}`),
        text: `From: ${fields.name} <${fields.email}>\n\n${fields.message}`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.id) {
      console.error("Contact form: Resend refused the message.", response.status, result?.name);
      return fail(502, "The mail service didn't accept your message, so it was not sent. Please try again later.");
    }
  } catch (error) {
    console.error("Contact form: Resend could not be reached.", error);
    return fail(502, "The mail service could not be reached, so your message was not sent. Please try again later.");
  }
  return Response.json({ sent: true });
}
