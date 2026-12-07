import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import {
  REGION,
  audit,
  chunk,
  db,
  requireAdmin,
  stringValue,
} from "./lib";

export const adminSendAnnouncement = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const subject = stringValue(request.data?.subject, "Subject", 3, 140);
  const message = stringValue(request.data?.message, "Message", 10, 2000);

  const announcementRef = db.collection("announcements").doc();
  await announcementRef.set({
    subject,
    message,
    sentBy: actor.uid,
    sentByName: actor.name,
    recipientCount: 0,
    createdAt: FieldValue.serverTimestamp(),
  });

  const students = await db
    .collection("users")
    .where("role", "==", "student")
    .where("isActive", "==", true)
    .get();

  let recipientCount = 0;
  for (const group of chunk(students.docs, 400)) {
    const batch = db.batch();
    for (const student of group) {
      const notificationRef = db.collection("notifications").doc();
      batch.set(notificationRef, {
        userId: student.id,
        writingId: null,
        type: "admin_announcement",
        title: subject,
        message,
        isRead: false,
        createdAt: Timestamp.now(),
      });
      recipientCount += 1;
    }
    await batch.commit();
  }

  await announcementRef.update({ recipientCount });
  await audit(actor, "send_announcement", "announcement", announcementRef.id, {
    subject,
    recipientCount,
  });

  return { recipientCount };
});
