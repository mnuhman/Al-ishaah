import { callFunction } from "@/services/functions.service";

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  await callFunction<typeof input & Record<string, unknown>, { ok: true }>("submitContactMessage", { ...input });
}
