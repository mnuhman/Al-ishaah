import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { afterAll, beforeAll, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-swp",
    firestore: {
      rules: readFileSync(resolve("firestore.rules"), "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });

  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "users", "student1"), {
      role: "student",
      isActive: true,
      email: "student1@example.org",
      displayName: "Student One",
    });
    await setDoc(doc(db, "users", "student2"), {
      role: "student",
      isActive: true,
      email: "student2@example.org",
      displayName: "Student Two",
    });
    await setDoc(doc(db, "users", "inactive1"), {
      role: "student",
      isActive: false,
      email: "inactive@example.org",
      displayName: "Inactive Student",
    });
    await setDoc(doc(db, "users", "admin1"), {
      role: "admin",
      isActive: true,
      email: "admin@example.org",
      displayName: "Administrator",
    });
    await setDoc(doc(db, "users", "claimOnly"), {
      role: "student",
      isActive: true,
      email: "claimonly@example.org",
      displayName: "Claim Only",
    });

    await setDoc(doc(db, "writings", "writing1"), {
      authorId: "student1",
      title: "Private draft",
      status: "draft",
      visibility: "private",
    });
    await setDoc(doc(db, "writings", "writing2"), {
      authorId: "student2",
      title: "Another student draft",
      status: "draft",
      visibility: "private",
    });
    await setDoc(doc(db, "publicWritings", "public1"), {
      authorId: "student1",
      title: "Published writing",
      status: "approved",
      visibility: "public",
    });
    await setDoc(doc(db, "publicAuthors", "student1"), {
      displayName: "Student One",
      writingCount: 1,
    });
    await setDoc(doc(db, "categories", "active"), {
      name: "Poetry",
      isActive: true,
      sortOrder: 1,
    });
    await setDoc(doc(db, "categories", "inactive"), {
      name: "Retired",
      isActive: false,
      sortOrder: 2,
    });
    await setDoc(doc(db, "feedback", "feedback1"), {
      writingId: "writing1",
      authorId: "student1",
      action: "approved",
      comment: "Well done.",
    });
    await setDoc(doc(db, "reviews", "review1"), {
      writingId: "writing1",
      action: "internal_note",
      comment: "Internal only.",
    });
    await setDoc(doc(db, "notifications", "notification1"), {
      userId: "student1",
      writingId: "writing1",
      title: "Notification",
      message: "Message",
      isRead: false,
    });
    await setDoc(doc(db, "notifications", "notification2"), {
      userId: "student2",
      writingId: "writing2",
      title: "Other notification",
      message: "Message",
      isRead: false,
    });
    await setDoc(doc(db, "auditLogs", "audit1"), {
      actorId: "admin1",
      action: "approved",
    });
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

describe("Firestore security rules", () => {
  it("allows anonymous visitors to read only the public library projections", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, "publicWritings", "public1")));
    await assertSucceeds(getDoc(doc(db, "publicAuthors", "student1")));
    await assertSucceeds(getDoc(doc(db, "categories", "active")));
    await assertFails(getDoc(doc(db, "categories", "inactive")));
    await assertFails(getDoc(doc(db, "writings", "writing1")));
    await assertFails(getDoc(doc(db, "users", "student1")));
    await assertFails(getDoc(doc(db, "feedback", "feedback1")));
    await assertFails(getDoc(doc(db, "reviews", "review1")));
    await assertFails(getDoc(doc(db, "notifications", "notification1")));
    await assertFails(getDoc(doc(db, "auditLogs", "audit1")));
  });

  it("lets a student read only their own writing and feedback", async () => {
    const db = testEnv.authenticatedContext("student1").firestore();
    await assertSucceeds(getDoc(doc(db, "writings", "writing1")));
    await assertFails(getDoc(doc(db, "writings", "writing2")));
    await assertSucceeds(
      getDocs(query(collection(db, "writings"), where("authorId", "==", "student1"))),
    );
    await assertSucceeds(
      getDocs(
        query(
          collection(db, "feedback"),
          where("writingId", "==", "writing1"),
          where("authorId", "==", "student1"),
        ),
      ),
    );
    await assertFails(getDoc(doc(db, "reviews", "review1")));
    await assertFails(getDoc(doc(db, "notifications", "notification2")));
  });

  it("denies client writes to writings even for administrators", async () => {
    const db = testEnv.authenticatedContext("admin1", { admin: true }).firestore();
    await assertFails(setDoc(doc(db, "writings", "new-writing"), { authorId: "student1" }));
    await assertFails(updateDoc(doc(db, "writings", "writing1"), { status: "approved" }));
    await assertFails(setDoc(doc(db, "publicWritings", "public1"), { title: "Tampered" }));
  });

  it("requires both the admin claim and an active admin profile", async () => {
    const adminDb = testEnv.authenticatedContext("admin1", { admin: true }).firestore();
    await assertSucceeds(getDoc(doc(adminDb, "writings", "writing2")));
    await assertSucceeds(getDocs(collection(adminDb, "reviews")));
    await assertSucceeds(getDocs(collection(adminDb, "auditLogs")));

    const claimOnlyDb = testEnv.authenticatedContext("claimOnly", { admin: true }).firestore();
    await assertFails(getDoc(doc(claimOnlyDb, "writings", "writing2")));
    await assertFails(getDocs(collection(claimOnlyDb, "reviews")));

    const inactiveDb = testEnv.authenticatedContext("inactive1").firestore();
    await assertFails(getDoc(doc(inactiveDb, "writings", "writing1")));
  });

  it("allows owners to mark their own notifications as read only", async () => {
    const db = testEnv.authenticatedContext("student1").firestore();
    await assertSucceeds(getDoc(doc(db, "notifications", "notification1")));
    await assertSucceeds(updateDoc(doc(db, "notifications", "notification1"), { isRead: true }));
    await assertFails(updateDoc(doc(db, "notifications", "notification1"), { title: "Changed" }));
    await assertFails(updateDoc(doc(db, "notifications", "notification2"), { isRead: true }));
    await assertFails(setDoc(doc(db, "notifications", "new-notification"), { userId: "student1" }));
  });

  it("protects private account data", async () => {
    const studentDb = testEnv.authenticatedContext("student1").firestore();
    await assertSucceeds(getDoc(doc(studentDb, "users", "student1")));
    await assertFails(getDoc(doc(studentDb, "users", "student2")));
    await assertFails(setDoc(doc(studentDb, "users", "student1"), { role: "admin" }));

    const adminDb = testEnv.authenticatedContext("admin1", { admin: true }).firestore();
    await assertSucceeds(getDoc(doc(adminDb, "users", "student2")));
    await assertSucceeds(getDocs(collection(adminDb, "users")));
  });

  it("keeps contact messages and rate limits private", async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, "contactMessages", "message1"), { name: "Visitor", message: "Hello" });
      await setDoc(doc(db, "contactRateLimits", "hash1"), { lastSentAt: new Date() });
    });

    const studentDb = testEnv.authenticatedContext("student1").firestore();
    await assertFails(getDoc(doc(studentDb, "contactMessages", "message1")));
    await assertFails(getDoc(doc(studentDb, "contactRateLimits", "hash1")));

    const adminDb = testEnv.authenticatedContext("admin1", { admin: true }).firestore();
    await assertSucceeds(getDoc(doc(adminDb, "contactMessages", "message1")));
  });
});
