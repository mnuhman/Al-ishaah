import { FieldValue } from "firebase-admin/firestore";
import { onCall } from "firebase-functions/v2/https";
import {
  REGION,
  audit,
  booleanValue,
  db,
  emailValue,
  numberValue,
  optionalString,
  requireAdmin,
  stringValue,
} from "./lib";

export const adminUpdateSettings = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const siteName = stringValue(request.data?.siteName, "Site name", 2, 120);
  const siteNameMl = optionalString(request.data?.siteNameMl, "Malayalam site name", 160);
  const tagline = optionalString(request.data?.tagline, "Tagline", 200);
  const taglineMl = optionalString(request.data?.taglineMl, "Malayalam tagline", 240);
  const aboutText = optionalString(request.data?.aboutText, "About text", 8000);
  const aboutTextMl = optionalString(request.data?.aboutTextMl, "Malayalam about text", 12000);
  const submissionGuidelines = optionalString(request.data?.submissionGuidelines, "Submission guidelines", 12000);
  const privacyPolicy = optionalString(request.data?.privacyPolicy, "Privacy policy", 12000);
  const contactEmail = emailValue(request.data?.contactEmail);
  const contactPhone = optionalString(request.data?.contactPhone, "Contact phone", 40);
  const address = optionalString(request.data?.address, "Address", 300);
  const maxUploadSizeMb = numberValue(request.data?.maxUploadSizeMb, "Maximum upload size", 1, 25);
  const allowPublicDownloads = booleanValue(request.data?.allowPublicDownloads, "Public downloads");

  await db.doc("settings/general").set({
    siteName,
    siteNameMl,
    tagline,
    taglineMl,
    aboutText,
    aboutTextMl,
    submissionGuidelines,
    privacyPolicy,
    contactEmail,
    contactPhone,
    address,
    maxUploadSizeMb,
    allowPublicDownloads,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actor.uid,
  });

  await audit(actor, "update_settings", "settings", "general", {
    siteName,
    maxUploadSizeMb,
    allowPublicDownloads,
  });

  return { ok: true };
});
