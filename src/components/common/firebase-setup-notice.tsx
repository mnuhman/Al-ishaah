import { DatabaseZap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function FirebaseSetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-xl">
        <CardHeader>
          <div className="mb-2 flex size-11 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <DatabaseZap className="size-5" />
          </div>
          <CardTitle>Firebase configuration required</CardTitle>
          <CardDescription>
            This application uses Firebase for authentication and the database, and Supabase for uploaded files. No
            Firebase credentials were found in this build.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
          <p>
            Copy <code className="rounded bg-muted px-1.5 py-0.5">.env.example</code> to{" "}
            <code className="rounded bg-muted px-1.5 py-0.5">.env</code>, add the web app configuration from your
            Firebase project, and restart the development server. See the README for full setup instructions.
          </p>
          <pre className="overflow-x-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-200">
{`VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
VITE_SUPABASE_BUCKET=...`}
          </pre>
          <Button variant="outline" onClick={() => window.location.reload()}>
            Reload after configuring
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
