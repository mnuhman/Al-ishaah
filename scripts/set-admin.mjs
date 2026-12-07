#!/usr/bin/env node
/**
 * Grant or revoke administrator access for the Student Writing Portal.
 *
 * Administrator access requires BOTH:
 *   1. The Firebase Auth custom claim `admin: true`
 *   2. A Firestore user document with `role: "admin"` and `isActive: true`
 *
 * This script is the only supported way to create the first administrator.
 * It uses Application Default Credentials. Run `gcloud auth application-default login`
 * or set GOOGLE_APPLICATION_CREDENTIALS to a service account with Firebase
 * Admin and Firestore permissions before running it.
 *
 * Usage:
 *   node scripts/set-admin.mjs --email admin@example.org
 *   node scripts/set-admin.mjs --uid FIREBASE_UID --project my-project
 *   node scripts/set-admin.mjs --email admin@example.org --remove
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

function parseArguments(argv) {
  const args = { remove: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--remove") {
      args.remove = true;
      continue;
    }
    if (argument === "--email" || argument === "--uid" || argument === "--project") {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error(`Missing value for ${argument}.`);
      }
      args[argument.slice(2)] = value;
      index += 1;
      continue;
    }
    if (argument === "--help" || argument === "-h") {
      args.help = true;
      continue;
    }
    throw new Error(`Unknown argument: ${argument}`);
  }
  return args;
}

function projectFromFirebaserc() {
  try {
    const content = readFileSync(resolve(".firebaserc"), "utf8");
    const parsed = JSON.parse(content);
    const project = parsed?.projects?.default;
    if (typeof project === "string" && project && !project.includes("replace-with")) {
      return project;
    }
  } catch {
    // No .firebaserc; fall through to environment variables.
  }
  return undefined;
}

function printUsage() {
  console.log(`Usage:
  node scripts/set-admin.mjs --email admin@example.org [--project my-project]
  node scripts/set-admin.mjs --uid FIREBASE_UID [--project my-project]
  node scripts/set-admin.mjs --email admin@example.org --remove

Environment:
  GOOGLE_APPLICATION_CREDENTIALS  Path to a Firebase Admin service account JSON.
  FIREBASE_PROJECT_ID             Firebase project ID when --project is omitted.
`);
}

async function main() {
  const args = parseArguments(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }
  if (!args.email && !args.uid) {
    printUsage();
    throw new Error("Provide --email or --uid.");
  }

  const projectId = args.project || process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || projectFromFirebaserc();
  if (!projectId) {
    throw new Error("No Firebase project selected. Pass --project or create .firebaserc from .firebaserc.example.");
  }

  if (!getApps().length) {
    initializeApp({
      credential: applicationDefault(),
      projectId,
    });
  }

  const auth = getAuth();
  const db = getFirestore();
  const user = args.uid ? await auth.getUser(args.uid) : await auth.getUserByEmail(args.email);
  const userRef = db.collection("users").doc(user.uid);
  const existingProfile = await userRef.get();

  if (args.remove) {
    const claims = { ...(user.customClaims ?? {}) };
    delete claims.admin;
    await auth.setCustomUserClaims(user.uid, claims);
    if (existingProfile.exists && existingProfile.data()?.role === "admin") {
      await userRef.update({ role: "student", updatedAt: FieldValue.serverTimestamp() });
    }
    await auth.revokeRefreshTokens(user.uid);
    console.log(`Administrator access removed for ${user.email ?? user.uid}.`);
    console.log("The user must sign out and sign in again before the change takes effect.");
    return;
  }

  const claims = { ...(user.customClaims ?? {}), admin: true };
  await auth.setCustomUserClaims(user.uid, claims);

  const displayName = user.displayName?.trim() || user.email?.split("@")[0] || "Administrator";
  if (existingProfile.exists) {
    await userRef.set(
      {
        role: "admin",
        isActive: true,
        email: (user.email ?? "").toLowerCase(),
        displayName,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  } else {
    await userRef.set({
      displayName,
      email: (user.email ?? "").toLowerCase(),
      studentId: null,
      className: null,
      role: "admin",
      profileVisibility: "private",
      bio: "",
      avatarUrl: null,
      searchTokens: [],
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      isActive: true,
    });
  }

  await auth.revokeRefreshTokens(user.uid);
  console.log(`Administrator access granted for ${user.email ?? user.uid}.`);
  console.log("The user must sign out and sign in again so the custom claim is refreshed.");
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Could not update administrator access: ${message}`);
  console.error("Check that Application Default Credentials and the Firebase project ID are configured.");
  process.exitCode = 1;
});
