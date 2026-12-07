import { doc, getDoc } from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type { SiteSettings } from "@/types";
import { callFunction } from "@/services/functions.service";

export const DEFAULT_SETTINGS: Omit<SiteSettings, "updatedAt" | "updatedBy"> = {
  siteName: "Student Writing Portal",
  siteNameMl: "വിദ്യാർത്ഥി രചനാ പോർട്ടൽ",
  tagline: "A home for student voices.",
  taglineMl: "വിദ്യാർത്ഥി ശബ്ദങ്ങൾക്ക് ഒരു വീട്.",
  aboutText:
    "The Student Writing Portal is a curated digital library dedicated to preserving and sharing literary work created by students. Poetry, short stories, essays, travelogues, memoirs, speeches, reviews and research writing all find a home here. Every submission is reviewed by our editorial team before it is published, and students retain authorship of their work.",
  aboutTextMl:
    "വിദ്യാർത്ഥികൾ എഴുതുന്ന സാഹിത്യരചനകൾ സംരക്ഷിക്കാനും പങ്കിടാനും സമർപ്പിച്ചിരിക്കുന്ന ഒരു ഡിജിറ്റൽ ഗ്രന്ഥശാലയാണ് വിദ്യാർത്ഥി രചനാ പോർട്ടൽ. കവിത, ചെറുകഥ, ലേഖനം, യാത്രാവിവരണം, അനുഭവക്കുറിപ്പ്, പ്രസംഗം, പുസ്തക നിരൂപണം, ഗവേഷണ രചന തുടങ്ങിയവയ്ക്ക് ഇവിടെ ഇടമുണ്ട്. പ്രസിദ്ധീകരണത്തിന് മുൻപ് ഓരോ രചനയും എഡിറ്റോറിയൽ സംഘം അവലോകനം ചെയ്യുന്നു.",
  submissionGuidelines:
    "1. Submit only your own original work.\n2. You may submit poetry, short stories, essays, travelogues, memoirs, speeches, book reviews, articles, Islamic literature, translations, research writing and other literary forms.\n3. Typed entries should be carefully proofread. Uploaded documents must be PDF, DOC or DOCX and no larger than 10 MB.\n4. Do not include another person's private information without consent.\n5. The editorial team may request revisions, and every revision must be resubmitted for review.\n6. Previously published work may be submitted only if you hold the rights to republish it.\n7. Plagiarism or AI-generated work presented as original may lead to rejection.\n8. By submitting, you confirm that the library may publish and preserve an approved version of your writing. You remain the author and retain copyright.",
  privacyPolicy:
    "We collect the account information needed to operate the library: your name, email address, student ID and class or batch. Your email address, account details, private drafts and review notes are never shown on the public website. Administrators can access submission records only for review, moderation and support purposes. Uploaded files are stored privately and are made publicly readable only after approval and explicit publication authorization. We do not sell personal data. To request correction or deletion of your account information, contact the library administrator.",
  contactEmail: "library@example.org",
  contactPhone: "",
  address: "",
  maxUploadSizeMb: 10,
  allowPublicDownloads: true,
};

export async function getSiteSettings(): Promise<SiteSettings> {
  const snapshot = await getDoc(doc(getDb(), "settings", "general"));
  if (!snapshot.exists()) {
    return { ...DEFAULT_SETTINGS, updatedAt: null, updatedBy: null };
  }
  return { ...DEFAULT_SETTINGS, ...(snapshot.data() as Partial<SiteSettings>), updatedAt: snapshot.data().updatedAt ?? null, updatedBy: snapshot.data().updatedBy ?? null };
}

export async function updateSiteSettings(settings: Omit<SiteSettings, "updatedAt" | "updatedBy">): Promise<void> {
  await callFunction("adminUpdateSettings", { ...settings });
}
