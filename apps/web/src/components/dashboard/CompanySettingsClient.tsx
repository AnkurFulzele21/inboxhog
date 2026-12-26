"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  CheckCircle,
  Copy,
  CreditCard,
  GearSix,
  Key,
  PaperPlaneTilt,
  Trash,
  UploadSimple,
  UserCircle,
  UsersThree,
} from "@phosphor-icons/react";
import { WorkspaceCustomizationForm } from "./WorkspaceCustomizationForm";
import { notifyDashboard } from "./DashboardNotifications";
import { DialogModal } from "@/components/ui/dialog-modal";
import { StatusNotice } from "@/components/ui/status-notice";
import { ToggleSwitch } from "@/components/ui/toggle-switch";
import { cn } from "@/lib/utils";

export interface UserProfileState {
  email: string;
  fullName: string;
  jobTitle: string;
  bio: string;
  avatarUrl: string | null;
}

export interface SettingsTeamMember {
  user_id: string;
  role: string;
  created_at: string;
  email?: string | null;
  full_name?: string | null;
}

export interface SettingsInvitation {
  id: string;
  email: string;
  role: string;
  group_name: string;
  status: string;
  created_at: string;
  invite_url?: string | null;
}

export interface CompanyPrefsState {
  timezone: string;
  language: "en" | "es" | "fr" | "de" | "pt" | "hi";
  disableUrlShortener: boolean;
  desktopNewMessage: boolean;
  desktopAssigned: boolean;
  emailDigest: boolean;
  failedReelAlerts: boolean;
  notificationEmail: string;
  notificationPhone: string;
  invoiceCompanyName: string;
  invoiceTaxId: string;
  invoiceAddress: string;
}

export type SettingsSection =
  | "profile"
  | "general"
  | "notifications"
  | "team"
  | "billing"
  | "developer";

export function CompanySettingsClient({
  initialSection = "profile",
  currentUserId = "",
  isAdmin,
  role,
  plan,
  customization,
  initialPrefs,
  initialProfile,
  initialMembers,
  initialInvitations,
  migrationRequired,
}: {
  initialSection?: SettingsSection;
  currentUserId?: string;
  isAdmin: boolean;
  role: string;
  plan: string;
  customization: {
    workspaceName: string;
    byoLlmProvider: "gemini" | "openai" | "anthropic" | null;
    hasByoLlmKey: boolean;
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  initialPrefs: CompanyPrefsState;
  initialProfile: UserProfileState;
  initialMembers: SettingsTeamMember[];
  initialInvitations: SettingsInvitation[];
  migrationRequired: boolean;
}) {
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [profile, setProfile] = useState<UserProfileState>(initialProfile);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [prefs, setPrefs] = useState<CompanyPrefsState>(initialPrefs);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [invitations, setInvitations] =
    useState<SettingsInvitation[]>(initialInvitations);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "admin">("member");
  const [inviteGroup, setInviteGroup] = useState("General");
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const saveCompanyPrefs = async (patch: Record<string, unknown>, successMsg: string) => {
    if (!isAdmin) return;
    setError(null);
    setNotice(null);
    setSavingPrefs(true);
    try {
      const res = await fetch("/api/settings/company", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Failed to save settings.");
      setNotice(successMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setInviteError(null);
    setError(null);
    setNotice(null);
    setInviting(true);
    try {
      const res = await fetch("/api/settings/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: inviteRole,
          groupName: inviteGroup.trim() || "General",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        invitation?: SettingsInvitation;
        emailSent?: boolean;
        emailSkipped?: boolean;
        error?: string;
      };
      if (!res.ok || !json.invitation) {
        throw new Error(json.error || "Failed to invite teammate.");
      }
      setInvitations((prev) => [json.invitation!, ...prev]);
      setInviteEmail("");
      setInviteRole("member");
      setInviteGroup("General");
      setInviteError(null);
      setInviteModalOpen(false);
      setNotice(
        json.emailSent
          ? `Invite email sent to ${json.invitation.email}. You can also copy the invite link below.`
          : `Invite created for ${json.invitation.email}. Copy the invite link below and share it with them directly.`
      );
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Failed to save invite.");
    } finally {
      setInviting(false);
    }
  };

  const handleCopyInviteLink = async (inv: SettingsInvitation) => {
    if (!inv.invite_url) return;
    try {
      await navigator.clipboard.writeText(inv.invite_url);
      setCopiedInviteId(inv.id);
      notifyDashboard({ message: `Invite link copied for ${inv.email}.`, tone: "success" });
      window.setTimeout(() => {
        setCopiedInviteId((curr) => (curr === inv.id ? null : curr));
      }, 2200);
    } catch {
      setError("Could not copy link. Please copy it manually.");
    }
  };

  const handleResendInvite = async (inv: SettingsInvitation) => {
    if (!isAdmin || resendingId === inv.id) return;
    setError(null);
    setNotice(null);
    setResendingId(inv.id);
    try {
      const res = await fetch("/api/settings/team", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId: inv.id }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        inviteUrl?: string;
        emailSent?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Could not resend invitation.");
      }
      if (json.inviteUrl) {
        setInvitations((list) =>
          list.map((row) =>
            row.id === inv.id ? { ...row, invite_url: json.inviteUrl } : row
          )
        );
      }
      setNotice(
        json.emailSent
          ? `Resent invite email to ${inv.email}.`
          : `Fresh invite link generated for ${inv.email}. Use Copy link to share it directly.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend invitation.");
    } finally {
      setResendingId(null);
    }
  };

  const handleRevokeInvite = async (inv: SettingsInvitation) => {
    if (!isAdmin) return;
    const prev = invitations;
    setInvitations((list) => list.filter((i) => i.id !== inv.id));
    try {
      const res = await fetch(`/api/settings/team?id=${encodeURIComponent(inv.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to revoke invitation.");
      setNotice(`Revoked invite for ${inv.email}.`);
    } catch {
      setInvitations(prev);
      setError("Could not revoke invitation.");
    }
  };

  const handleAvatarUpload = async (file: File) => {
    setError(null);
    const validType = file.type === "image/jpeg" || file.type === "image/png";
    if (!validType) {
      setError("Profile photo must be a JPG or PNG image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photo must be 5 MB or smaller.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const presignRes = await fetch("/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mimeType: file.type,
          fileSizeBytes: file.size,
        }),
      });
      const presignJson = (await presignRes.json().catch(() => ({}))) as {
        uploadUrl?: string;
        objectKey?: string;
        error?: string;
      };
      if (!presignRes.ok || !presignJson.uploadUrl || !presignJson.objectKey) {
        throw new Error(presignJson.error || "Image upload is unavailable right now.");
      }
      const parsedPut = new URL(presignJson.uploadUrl);
      if (
        parsedPut.protocol !== "https:" ||
        !parsedPut.hostname.toLowerCase().endsWith(".r2.cloudflarestorage.com")
      ) {
        throw new Error("Blocked unexpected upload destination.");
      }
      const putRes = await fetch(presignJson.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("Could not upload profile photo to storage.");
      }
      const saveRes = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarObjectKey: presignJson.objectKey }),
      });
      const saveJson = (await saveRes.json().catch(() => ({}))) as {
        profile?: UserProfileState;
        error?: string;
      };
      if (!saveRes.ok || !saveJson.profile) {
        throw new Error(saveJson.error || "Could not save profile photo.");
      }
      setProfile(saveJson.profile);
      window.dispatchEvent(
        new CustomEvent("inboxhog:profile-updated", {
          detail: {
            fullName: saveJson.profile.fullName,
            avatarUrl: saveJson.profile.avatarUrl,
          },
        })
      );
      notifyDashboard({ message: "Profile photo updated.", tone: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: profile.fullName.trim(),
          jobTitle: profile.jobTitle.trim(),
          bio: profile.bio.trim(),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        profile?: UserProfileState;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        throw new Error(json.error || "Could not save profile.");
      }
      setProfile(json.profile);
      window.dispatchEvent(
        new CustomEvent("inboxhog:profile-updated", {
          detail: {
            fullName: json.profile.fullName,
            avatarUrl: json.profile.avatarUrl,
          },
        })
      );
      notifyDashboard({ message: "Profile saved.", tone: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setSavingProfile(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarObjectKey: null }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        profile?: UserProfileState;
        error?: string;
      };
      if (!res.ok || !json.profile) {
        throw new Error(json.error || "Could not remove photo.");
      }
      setProfile(json.profile);
      window.dispatchEvent(
        new CustomEvent("inboxhog:profile-updated", {
          detail: { avatarUrl: null },
        })
      );
      notifyDashboard({ message: "Profile photo removed.", tone: "info" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove photo.");
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: Array<{ id: SettingsSection; label: string; icon: typeof GearSix }> = [
    { id: "profile", label: "My Profile", icon: UserCircle },
    { id: "general", label: "General", icon: GearSix },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "team", label: "Team & Groups", icon: UsersThree },
    { id: "billing", label: "Billing & Invoices", icon: CreditCard },
    { id: "developer", label: "Webhooks & AI Keys", icon: Key },
  ];

  return (
    <div className="space-y-5">
      {error && (
        <div role="alert" className="rounded-xl border border-[#EAECEF] bg-white px-4 py-3 text-xs text-[#B42318]">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E40AF]">
          <CheckCircle className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
          {notice}
        </div>
      )}

      {migrationRequired && (
        <StatusNotice
          tone="info"
          message="Some workspace settings are temporarily syncing. Refresh shortly."
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        {/* Left Settings Sub-Nav */}
        <nav aria-label="Settings sections" className="flex flex-wrap gap-1 lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all active:scale-[0.98]",
                  active
                    ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8] shadow-[0_1px_2px_rgba(29,78,216,0.08)]"
                    : "text-[#525866] hover:bg-white hover:text-[#0B0D12]"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" weight={active ? "fill" : "regular"} />
                {item.label}
              </button>
            );
          })}
          <Link
            href="/dashboard/accounts"
            className="mt-2 hidden items-center justify-between rounded-xl border border-[#E4E7EC]/80 bg-white/70 px-3.5 py-2.5 text-xs font-medium text-[#525866] transition-colors hover:border-[#DBEAFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] lg:flex"
          >
            <span>Instagram accounts</span>
            <span aria-hidden="true">→</span>
          </Link>
        </nav>

        <div className="min-w-0 space-y-5">
          {section === "profile" && (
            <form
              onSubmit={handleSaveProfile}
              className="space-y-6 rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]"
            >
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                  My profile
                </h2>
                <p className="mt-1 text-xs text-[#525866]">
                  Add your display name and photo shown across your InboxHog dashboard.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-b border-[#F2F4F7] pb-5">
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName || profile.email}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-full border border-[#E4E7EC] object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                    <UserCircle className="h-10 w-10" weight="fill" />
                  </span>
                )}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3.5 text-xs font-medium text-[#0B0D12] transition-colors hover:bg-[#F8F9FB]">
                      <UploadSimple className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      {uploadingAvatar ? "Uploading…" : "Upload photo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        disabled={uploadingAvatar}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleAvatarUpload(file);
                          e.currentTarget.value = "";
                        }}
                      />
                    </label>
                    {profile.avatarUrl && (
                      <button
                        type="button"
                        disabled={savingProfile || uploadingAvatar}
                        onClick={() => void handleRemoveAvatar()}
                        className="rounded-full px-3 py-1.5 text-xs font-medium text-[#667085] hover:bg-[#F2F4F7] hover:text-[#0B0D12]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#667085]">
                    JPG or PNG, up to 5 MB.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-medium text-[#344054]">
                    Full name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    maxLength={80}
                    value={profile.fullName}
                    onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
                    placeholder="Your name"
                    className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-role" className="block text-xs font-medium text-[#344054]">
                    Role or title
                  </label>
                  <input
                    id="prof-role"
                    type="text"
                    maxLength={80}
                    value={profile.jobTitle}
                    onChange={(e) => setProfile((p) => ({ ...p, jobTitle: e.target.value }))}
                    placeholder="e.g. Founder, Creator, Growth Lead"
                    className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prof-email" className="block text-xs font-medium text-[#344054]">
                  Email address
                </label>
                <input
                  id="prof-email"
                  type="email"
                  disabled
                  value={profile.email}
                  className="mt-1.5 w-full max-w-md rounded-xl border border-[#EAECEF] bg-[#F5F6F8] px-3.5 py-2 text-sm text-[#667085]"
                />
              </div>

              <div>
                <label htmlFor="prof-bio" className="block text-xs font-medium text-[#344054]">
                  Short bio (optional)
                </label>
                <textarea
                  id="prof-bio"
                  rows={2}
                  maxLength={280}
                  value={profile.bio}
                  onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
                  placeholder="What are you building or creating?"
                  className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile || uploadingAvatar}
                  className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  {savingProfile ? "Saving…" : "Save profile"}
                </button>
              </div>
            </form>
          )}

          {section === "general" && (
            <div className="space-y-5 rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                  General preferences
                </h2>
                <p className="mt-1 text-xs text-[#525866]">
                  Set workspace timezone, language, and link-shortening behavior.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ws-tz" className="block text-xs font-medium text-[#344054]">
                    Time zone
                  </label>
                  <select
                    id="ws-tz"
                    disabled={!isAdmin}
                    value={prefs.timezone}
                    onChange={(e) => setPrefs((p) => ({ ...p, timezone: e.target.value }))}
                    className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  >
                    {["UTC", "Asia/Kolkata", "America/New_York", "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Singapore"].map(
                      (tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="ws-lang" className="block text-xs font-medium text-[#344054]">
                    Language
                  </label>
                  <select
                    id="ws-lang"
                    disabled={!isAdmin}
                    value={prefs.language}
                    onChange={(e) =>
                      setPrefs((p) => ({
                        ...p,
                        language: e.target.value as CompanyPrefsState["language"],
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  >
                    <option value="en">English</option>
                    <option value="es">Spanish</option>
                    <option value="fr">French</option>
                    <option value="de">German</option>
                    <option value="pt">Portuguese</option>
                    <option value="hi">Hindi</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E4E7EC] bg-[#F8F9FB] p-4">
                <div>
                  <p className="text-sm font-medium text-[#0B0D12]">
                    Disable card URL shortener
                  </p>
                  <p className="text-xs text-[#525866]">
                    Send direct approved HTTPS links inside DMs without redirecting through a shortener.
                  </p>
                </div>
                <ToggleSwitch
                  disabled={!isAdmin}
                  checked={prefs.disableUrlShortener}
                  ariaLabel="Disable card URL shortener"
                  onChange={(val) =>
                    setPrefs((p) => ({ ...p, disableUrlShortener: val }))
                  }
                />
              </div>

              {isAdmin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingPrefs}
                    onClick={() =>
                      void saveCompanyPrefs(
                        {
                          timezone: prefs.timezone,
                          language: prefs.language,
                          disableUrlShortener: prefs.disableUrlShortener,
                        },
                        "General settings saved."
                      )
                    }
                    className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    {savingPrefs ? "Saving…" : "Save preferences"}
                  </button>
                </div>
              )}
            </div>
          )}

          {section === "notifications" && (
            <div className="space-y-5 rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                  Notification settings
                </h2>
                <p className="mt-1 text-xs text-[#525866]">
                  Choose how your team receives inbox, lead, and failed-Reel alerts.
                </p>
              </div>

              <div className="divide-y divide-[#F2F4F7] rounded-2xl border border-[#EAECEF] px-4">
                {[
                  { key: "desktopNewMessage" as const, label: "New message in Inbox" },
                  { key: "desktopAssigned" as const, label: "Conversation assigned to me" },
                  { key: "emailDigest" as const, label: "Daily email lead summary" },
                  { key: "failedReelAlerts" as const, label: "Failed scheduled Reel alerts" },
                ].map((opt) => (
                  <div
                    key={opt.key}
                    className="flex items-center justify-between gap-3 py-3.5 text-sm text-[#0B0D12]"
                  >
                    <span>{opt.label}</span>
                    <ToggleSwitch
                      disabled={!isAdmin}
                      checked={prefs[opt.key]}
                      ariaLabel={opt.label}
                      onChange={(next) =>
                        setPrefs((p) => ({ ...p, [opt.key]: next }))
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="notif-email" className="block text-xs font-medium text-[#344054]">
                    Alert email
                  </label>
                  <input
                    id="notif-email"
                    type="email"
                    disabled={!isAdmin}
                    value={prefs.notificationEmail}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, notificationEmail: e.target.value }))
                    }
                    placeholder="alerts@yourbrand.com"
                    className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="notif-phone" className="block text-xs font-medium text-[#344054]">
                    Alert phone number
                  </label>
                  <input
                    id="notif-phone"
                    type="tel"
                    disabled={!isAdmin}
                    value={prefs.notificationPhone}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, notificationPhone: e.target.value }))
                    }
                    placeholder="+1 555 010 1234"
                    className="mt-1.5 w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              {isAdmin && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingPrefs}
                    onClick={() =>
                      void saveCompanyPrefs(
                        {
                          notificationPrefs: {
                            desktopNewMessage: prefs.desktopNewMessage,
                            desktopAssigned: prefs.desktopAssigned,
                            emailDigest: prefs.emailDigest,
                            failedReelAlerts: prefs.failedReelAlerts,
                          },
                          notificationEmail: prefs.notificationEmail,
                          notificationPhone: prefs.notificationPhone,
                        },
                        "Notification preferences saved."
                      )
                    }
                    className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    {savingPrefs ? "Saving…" : "Save notifications"}
                  </button>
                </div>
              )}
            </div>
          )}

          {section === "team" && (
            <div className="space-y-5">
              <div className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                      Active members ({initialMembers.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-[#667085]">
                      Invite teammates by email or share a signed 7-day invite link.
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setInviteModalOpen(true)}
                      className="inline-flex h-9 items-center rounded-full bg-[#1D4ED8] px-4 text-xs font-semibold text-white shadow-[0_6px_16px_-6px_rgba(29,78,216,0.4)] transition-all hover:bg-[#1E40AF] active:scale-[0.98]"
                    >
                      Invite teammate
                    </button>
                  )}
                </div>

                <DialogModal
                  open={inviteModalOpen}
                  onClose={() => {
                    setInviteError(null);
                    setInviteModalOpen(false);
                  }}
                  title="Invite a teammate"
                  subtitle="We'll email a signed invite link and also give you a 1-click copy link."
                  maxWidthClass="max-w-sm"
                >
                  <form onSubmit={handleInvite} className="space-y-4">
                    {inviteError && (
                      <StatusNotice tone="error" message={inviteError} />
                    )}
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Work email
                      </label>
                      <input
                        type="email"
                        required
                        autoFocus
                        aria-label="Teammate email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        placeholder="teammate@company.com"
                        className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none sm:text-xs"
                      />
                    </div>
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[#344054]">Role</p>
                      <div className="grid grid-cols-2 rounded-full border border-[#EAECEF] bg-[#F5F6F8] p-0.5 text-xs font-medium">
                        {(["member", "admin"] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            aria-pressed={inviteRole === r}
                            onClick={() => setInviteRole(r)}
                            className={cn(
                              "rounded-full py-1.5 capitalize transition-all",
                              inviteRole === r
                                ? "bg-white text-[#0B0D12] shadow-[0_1px_2px_rgba(11,13,18,0.08)]"
                                : "text-[#667085]"
                            )}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#344054]">
                        Group
                      </label>
                      <input
                        type="text"
                        aria-label="Group name"
                        value={inviteGroup}
                        onChange={(e) => setInviteGroup(e.target.value)}
                        placeholder="Sales, Support, Creators…"
                        className="mt-1.5 w-full rounded-xl border border-[#EAECEF] bg-[#FAFAFB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setInviteModalOpen(false)}
                        className="rounded-full px-4 py-2 text-xs font-medium text-[#525866]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={inviting}
                        className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white transition-all hover:bg-[#1E40AF] active:scale-[0.98] disabled:opacity-50"
                      >
                        {inviting ? "Sending…" : "Send invite"}
                      </button>
                    </div>
                  </form>
                </DialogModal>

                <ul className="mt-3 divide-y divide-[#F2F4F7] text-xs">
                  {initialMembers.map((m) => {
                    const isSelf =
                      (Boolean(currentUserId) && m.user_id === currentUserId) ||
                      (!currentUserId && m.role === "owner");
                    const displayName =
                      m.full_name ||
                      (isSelf ? profile.fullName || profile.email : m.email) ||
                      "Workspace member";
                    const displayEmail = m.email || (isSelf ? profile.email : null);
                    return (
                      <li key={m.user_id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate font-medium text-[#0B0D12]">
                            <span className="truncate">{displayName}</span>
                            {isSelf && (
                              <span className="shrink-0 rounded-full bg-[#F2F4F7] px-2 py-0.5 text-[10px] font-medium text-[#525866]">
                                You
                              </span>
                            )}
                          </p>
                          {displayEmail && displayEmail !== displayName && (
                            <p className="truncate text-[11px] text-[#667085]">
                              {displayEmail}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 font-semibold capitalize text-[#1D4ED8]">
                          {m.role}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                {invitations.length > 0 && (
                  <div className="mt-6 border-t border-[#F2F4F7] pt-4">
                    <h3 className="font-display text-sm font-semibold text-[#0B0D12]">
                      Pending invitations ({invitations.filter((i) => i.status === "pending").length})
                    </h3>
                    <ul className="mt-3 divide-y divide-[#F2F4F7] text-xs">
                      {invitations.map((inv) => {
                        const isPending = inv.status === "pending";
                        const isCopied = copiedInviteId === inv.id;
                        return (
                          <li
                            key={inv.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="truncate font-medium text-[#0B0D12]">
                                  {inv.email}
                                </p>
                                {!isPending && (
                                  <span className="shrink-0 rounded-full bg-[#F2F4F7] px-2 py-0.5 text-[10px] font-medium capitalize text-[#525866]">
                                    {inv.status}
                                  </span>
                                )}
                              </div>
                              <p className="text-[#667085]">
                                {inv.group_name} · <span className="capitalize">{inv.role}</span>
                              </p>
                            </div>
                            {isAdmin && (
                              <div className="flex shrink-0 items-center gap-1.5">
                                {isPending && inv.invite_url && (
                                  <button
                                    type="button"
                                    onClick={() => void handleCopyInviteLink(inv)}
                                    className={cn(
                                      "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition-all active:scale-[0.97]",
                                      isCopied
                                        ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                                        : "border-[#E4E7EC] bg-white text-[#344054] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
                                    )}
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="h-3.5 w-3.5" weight="bold" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="h-3.5 w-3.5" />
                                        Copy link
                                      </>
                                    )}
                                  </button>
                                )}
                                {isPending && (
                                  <button
                                    type="button"
                                    disabled={resendingId === inv.id}
                                    onClick={() => void handleResendInvite(inv)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#E4E7EC] bg-white px-3 text-[11px] font-medium text-[#344054] transition-all hover:bg-[#F8F9FB] hover:text-[#0B0D12] active:scale-[0.97] disabled:opacity-50"
                                  >
                                    <PaperPlaneTilt className="h-3 w-3" />
                                    {resendingId === inv.id ? "Sending…" : "Resend"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`Revoke ${inv.email}`}
                                  onClick={() => void handleRevokeInvite(inv)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E4E7EC] text-[#667085] transition-colors hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === "billing" && (
            <div className="space-y-5">
              <div className="rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
                      Current plan: <span className="capitalize text-[#1D4ED8]">{plan}</span>
                    </h2>
                    <p className="mt-1 text-xs text-[#525866]">
                      Manage upgrades, payment history, receipts, or cancellations.
                    </p>
                  </div>
                  <Link
                    href="/dashboard/billing"
                    className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                  >
                    Open Billing &amp; Portal
                  </Link>
                </div>
              </div>

              <div className="space-y-4 rounded-[20px] border border-[#E4E7EC]/90 bg-white p-6 shadow-[0_12px_30px_-18px_rgba(11,13,18,0.1),0_1px_2px_rgba(11,13,18,0.03)]">
                <h3 className="font-display text-base font-semibold text-[#0B0D12]">
                  Invoice details
                </h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    disabled={!isAdmin}
                    aria-label="Company legal name"
                    value={prefs.invoiceCompanyName}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, invoiceCompanyName: e.target.value }))
                    }
                    placeholder="Company legal name"
                    className="rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-sm"
                  />
                  <input
                    type="text"
                    disabled={!isAdmin}
                    aria-label="GST or VAT tax ID"
                    value={prefs.invoiceTaxId}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, invoiceTaxId: e.target.value }))
                    }
                    placeholder="GST / VAT / Tax ID"
                    className="rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-sm"
                  />
                </div>
                <textarea
                  rows={2}
                  disabled={!isAdmin}
                  aria-label="Billing address"
                  value={prefs.invoiceAddress}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, invoiceAddress: e.target.value }))
                  }
                  placeholder="Billing street address, city, postal code, country"
                  className="w-full rounded-xl border border-[#D0D5DD] bg-[#F8F9FB] px-3.5 py-2 text-base text-[#0B0D12] sm:text-sm"
                />
                {isAdmin && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={savingPrefs}
                      onClick={() =>
                        void saveCompanyPrefs(
                          {
                            invoiceDetails: {
                              companyName: prefs.invoiceCompanyName,
                              taxId: prefs.invoiceTaxId,
                              address: prefs.invoiceAddress,
                            },
                          },
                          "Invoice details saved."
                        )
                      }
                      className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
                    >
                      {savingPrefs ? "Saving…" : "Save invoice details"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {section === "developer" && (
            <div className="space-y-5">
              <WorkspaceCustomizationForm
                initial={customization}
                isAdmin={isAdmin}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-6 py-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0B0D12]">
                    Inbound n8n, Zapier &amp; Make API Keys
                  </h3>
                  <p className="mt-0.5 text-xs text-[#525866]">
                    Generate revocable API keys to connect n8n, Zapier, or custom scripts.
                  </p>
                </div>
                <Link
                  href="/dashboard/agents#api-keys"
                  className="rounded-full border border-[#D0D5DD] bg-white px-4 py-2 text-xs font-semibold text-[#344054] hover:bg-[#F2F4F7]"
                >
                  Manage API Keys →
                </Link>
              </div>
            </div>
          )}

          {/* Legal footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4E7EC] bg-white px-5 py-4 text-xs text-[#525866]">
            <span>
              Your role: <strong className="capitalize text-[#0B0D12]">{role}</strong>
            </span>
            <div className="flex flex-wrap gap-4">
              <Link href="/privacy" className="font-medium text-[#1D4ED8] hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="font-medium text-[#1D4ED8] hover:underline">
                Terms of Service
              </Link>
              <Link href="/data-deletion" className="font-medium text-[#1D4ED8] hover:underline">
                Data Deletion
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
