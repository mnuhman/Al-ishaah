import { Timestamp } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import {
  REGION,
  audit,
  db,
  emailHash,
  emailValue,
  optionalString,
  stringValue,
} from "./lib";

export const submitContactMessage = onCall({ region: REGION, cors: true }, async (request) => {
  const name = stringValue(request.data?.name, "Name", 2, 100);
  const email = emailValue(request.data?.email);
  const subject = stringValue(request.data?.subject, "Subject", 3, 160);
  const message = stringValue(request.data?.message, "Message", 10, 4000);
  const page = optionalString(request.data?.page, "Page", 200);

  const rateRef = db.collection("contactRateLimits").doc(emailHash(email));
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(rateRef);
    const lastSentAt = snapshot.data()?.lastSentAt;
    if (lastSentAt instanceof Timestamp && Date.now() - lastSentAt.toMillis() < 60_000) {
      throw new HttpsError(
        "resource-exhausted",
        "A message from this email address was sent recently. Please wait a minute before sending another.",
      );
    }
    transaction.set(rateRef, {
      lastSentAt: Timestamp.now(),
      expiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
    });
  });

  const contactRef = db.collection("contactMessages").doc();
  await contactRef.set({
    name,
    email,
    subject,
    message,
    page,
    status: "new",
    createdAt: Timestamp.now(),
  });

  await audit(
    { uid: "anonymous", name },
    "contact_message",
    "contactMessage",
    contactRef.id,
    { subject, email },
  );

  return { ok: true };
});
