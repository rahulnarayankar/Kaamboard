import { describe, expect, it } from "vitest";
import { mailEnabled, sendMail } from "@/lib/mail";

describe("mail", () => {
  it("stays quiet when SMTP_URL is unset", async () => {
    const previous = process.env.SMTP_URL;
    process.env.SMTP_URL = "";
    expect(mailEnabled()).toBe(false);
    await expect(sendMail({ to: "a@example.com", subject: "Hi", text: "Hello" })).resolves.toEqual({
      sent: false,
    });
    process.env.SMTP_URL = previous;
  });
});
