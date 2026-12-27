import { RuntimeSupabaseConfig } from "@/components/RuntimeSupabaseConfig";

export const dynamic = "force-dynamic";

export default function ResetPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Bracket access prevents Webpack from inlining build-time placeholders in GHCR images.
  const runtimeSupabaseUrl = process.env["NEXT_PUBLIC_SUPABASE_URL"] ?? "";
  const runtimeSupabaseAnonKey = process.env["NEXT_PUBLIC_SUPABASE_ANON_KEY"] ?? "";

  return (
    <>
      <RuntimeSupabaseConfig
        url={runtimeSupabaseUrl}
        anonKey={runtimeSupabaseAnonKey}
      />
      {children}
    </>
  );
}
