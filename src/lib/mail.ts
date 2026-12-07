import { readEnv } from "@/lib/env";

export function mailEnabled() {
  return readEnv("SMTP_URL").length > 0;
}

export async function sendMail(message: { to: string; subject: string; text: string }) {
  const url = readEnv("SMTP_URL");

  if (!url) {
    return { sent: false as const };
  }

  try {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(url);
    await transport.sendMail({
      from: readEnv("SMTP_FROM") || "Kaamboard <notices@localhost>",
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
    return { sent: true as const };
  } catch (error) {
    console.error(error);
    return { sent: false as const };
  }
}
