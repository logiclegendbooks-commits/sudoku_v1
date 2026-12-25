"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COUNTRY_OPTIONS } from "@/config/countries";
import { SITE_CONFIG } from "@/config/site";
import type { UserProfile } from "@/lib/auth/session";
import type { PurchaseProofView, PuzzlePhotoView } from "@/lib/proof/queries";

interface SettingsClientProps {
  profile: UserProfile;
  proof: PurchaseProofView | null;
  puzzlePhotos: PuzzlePhotoView[];
  amazonUrl: string;
}

export function SettingsClient({
  profile,
  proof,
  puzzlePhotos,
  amazonUrl,
}: SettingsClientProps) {
  const router = useRouter();

  // Profile state
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [countryCode, setCountryCode] = useState(profile.country_code || "US");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  // Notifications state
  const [notifyContest, setNotifyContest] = useState(profile.notify_contest_updates);
  const [notifyResults, setNotifyResults] = useState(profile.notify_results);
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const [notifErr, setNotifErr] = useState<string | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  // Delete account modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const isBookOwner = profile.role === "book_owner";
  const isGoogle = profile.auth_provider === "google";

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    setProfileErr(null);

    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, countryCode }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setProfileErr(data.error || "Could not save profile.");
      } else {
        setProfileMsg("Profile updated.");
        router.refresh();
      }
    } catch {
      setProfileErr("Network error. Please try again.");
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleSaveNotifications() {
    setNotifSaving(true);
    setNotifMsg(null);
    setNotifErr(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notifyContestUpdates: notifyContest,
          notifyResults,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotifErr(data.error || "Could not save notification preferences. Please try again.");
      } else {
        setNotifMsg("Notification preferences saved.");
      }
    } catch {
      setNotifErr("Network error. Could not save notification preferences.");
    } finally {
      setNotifSaving(false);
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPwSaving(true);
    setPwMsg(null);
    setPwErr(null);

    try {
      const res = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: isGoogle ? undefined : currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPwErr(data.error || "Could not update password.");
      } else {
        setPwMsg("Password updated.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPwErr("Network error. Please try again.");
    } finally {
      setPwSaving(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleting(true);
    setDeleteErr(null);

    try {
      const res = await fetch("/api/settings/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: isGoogle ? undefined : deletePassword,
          confirmText: isGoogle ? deleteConfirmText : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setDeleteErr(data.error || "Could not delete account.");
        setDeleting(false);
        return;
      }

      router.push("/account-deleted");
      router.refresh();
    } catch {
      setDeleteErr("Network error. Your account was not deleted.");
      setDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg max-w-4xl w-full mx-auto">
      <header className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-primary">
          Settings
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Manage your profile, book ownership, password, and account preferences.
        </p>
      </header>

      {/* 1. Profile */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-primary">Profile</h2>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">Full name</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">Country</span>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <div className="sm:col-span-2 flex flex-wrap items-center gap-gutter-md">
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
            >
              {profileSaving ? "Saving..." : "Save profile"}
            </button>
            {profileMsg && <span className="text-body-md text-success">{profileMsg}</span>}
            {profileErr && <span className="text-body-md text-error">{profileErr}</span>}
          </div>
        </form>
      </section>

      {/* 2. Book Ownership */}
      <section className="bg-surface-container-lowest border-2 border-accent rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-primary">
            {isBookOwner ? "Book ownership" : "Own the book? Become a book owner."}
          </h2>
          <span
            className={`inline-flex items-center px-gutter-md py-1 rounded-full font-label text-xs font-bold ${
              isBookOwner
                ? "bg-success-container text-on-success-container"
                : proof?.status === "pending"
                ? "bg-gold-container text-on-gold-container"
                : proof?.status === "rejected"
                ? "bg-error-container text-on-error-container"
                : "bg-surface-container text-on-surface-variant"
            }`}
          >
            {isBookOwner
              ? "Approved"
              : proof?.status === "pending"
              ? "Pending review"
              : proof?.status === "rejected"
              ? "Action needed"
              : "Not uploaded"}
          </span>
        </div>

        <p className="font-body text-body-md text-on-surface-variant">
          {isBookOwner
            ? "Your proof of purchase is approved. You are eligible for $1,000 per matched puzzle when you upload your finished page photos."
            : proof?.status === "pending"
            ? "Your proof of purchase is waiting for manual review."
            : proof?.status === "rejected"
            ? "One part of your proof needs to be replaced."
            : "Upload your Amazon order ID, order screenshot, and book photo to unlock the $1,000 per-puzzle prize tier."}
        </p>

        <div className="flex flex-wrap items-center gap-gutter-md">
          {!isBookOwner && (
            <Link
              href="/upload-proof"
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md bg-accent text-on-accent font-label text-label-lg hover:bg-secondary-container"
            >
              {proof?.status === "rejected"
                ? "Replace rejected part"
                : proof?.status === "pending"
                ? "View proof status"
                : "Upload proof of purchase"}
            </Link>
          )}
          <a
            href={amazonUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-tap-target font-label text-label-md text-primary underline underline-offset-4"
          >
            <span>View book on Amazon</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              open_in_new
            </span>
          </a>
        </div>
      </section>

      {/* 3. My Puzzle Photos (Book owners) */}
      {isBookOwner && (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-sm text-primary">My puzzle photos</h2>
          {puzzlePhotos.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-variant">
              You have not uploaded any puzzle page photos yet. Open any puzzle to add one.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
              {puzzlePhotos.map((p) => (
                <Link
                  key={p.puzzleNumber}
                  href={`/puzzles/${p.puzzleNumber}`}
                  className="rounded-md border border-outline-variant overflow-hidden bg-surface-container-low hover:border-primary transition-colors flex flex-col"
                >
                  {p.signedUrl ? (
                    <img
                      src={p.signedUrl}
                      alt={`Puzzle ${p.puzzleNumber}`}
                      className="w-full h-28 object-cover"
                    />
                  ) : (
                    <div className="w-full h-28 flex items-center justify-center text-outline text-sm">
                      Saved
                    </div>
                  )}
                  <span className="px-gutter-sm py-2 font-mono text-sm font-bold text-primary">
                    Puzzle {p.puzzleNumber}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. Password */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-primary">Password</h2>
        <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-gutter-md max-w-md">
          {!isGoogle && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-lg text-on-surface">
                Current password
              </span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>
          )}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">New password</span>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-on-surface">
              Confirm new password
            </span>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className="w-full min-h-tap-target px-gutter-md py-3 rounded-md bg-surface-container-lowest border border-outline-variant text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container cursor-pointer disabled:opacity-60"
            >
              {pwSaving ? "Updating..." : isGoogle ? "Set password" : "Update password"}
            </button>
            {pwMsg && <span className="text-body-md text-success">{pwMsg}</span>}
            {pwErr && <span className="text-body-md text-error">{pwErr}</span>}
          </div>
        </form>
      </section>

      {/* 5. Notifications */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-primary">Notifications</h2>
        <label className="flex items-center gap-gutter-sm cursor-pointer font-body text-body-md text-on-surface">
          <input
            type="checkbox"
            checked={notifyContest}
            onChange={(e) => setNotifyContest(e.target.checked)}
            className="w-5 h-5 rounded-sm border-outline text-primary focus:ring-primary"
          />
          <span>Contest deadline reminders and updates</span>
        </label>
        <label className="flex items-center gap-gutter-sm cursor-pointer font-body text-body-md text-on-surface">
          <input
            type="checkbox"
            checked={notifyResults}
            onChange={(e) => setNotifyResults(e.target.checked)}
            className="w-5 h-5 rounded-sm border-outline text-primary focus:ring-primary"
          />
          <span>Notify me when official results are declared</span>
        </label>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => void handleSaveNotifications()}
            disabled={notifSaving}
            className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md border-2 border-primary text-primary font-label text-label-lg hover:bg-surface-container-low cursor-pointer disabled:opacity-60"
          >
            {notifSaving ? "Saving..." : "Save preferences"}
          </button>
          {notifMsg && <span className="text-body-md text-success">{notifMsg}</span>}
          {notifErr && <span className="text-body-md text-error">{notifErr}</span>}
        </div>
      </section>

      {/* 6. Connect with us */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-sm text-primary">Connect with us</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Questions? Email us at{" "}
          <a
            href={`mailto:${SITE_CONFIG.supportEmail}`}
            className="text-primary font-bold underline underline-offset-4"
          >
            {SITE_CONFIG.supportEmail}
          </a>
          .
        </p>
      </section>

      {/* 7. Security / Sign-in method */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-sm text-primary">Security</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Email: <strong className="text-on-surface">{profile.email}</strong>
        </p>
        <p className="font-body text-body-md text-on-surface-variant">
          Sign-in method:{" "}
          <strong className="text-on-surface">
            {isGoogle ? "Google sign-in" : "Email and password"}
          </strong>
        </p>
      </section>

      {/* 8. Privacy / Delete account */}
      <section className="bg-surface-container-lowest border border-error rounded-md p-gutter-lg md:p-gutter-xl shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-sm text-error">Privacy</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Deleting your account permanently removes your account, puzzle progress, and all uploaded files. This cannot be undone.
        </p>
        <div>
          <button
            type="button"
            onClick={() => {
              setShowDeleteModal(true);
              setDeleteErr(null);
            }}
            className="inline-flex items-center justify-center min-h-tap-target px-gutter-xl py-2.5 rounded-md border-2 border-error text-error font-label text-label-lg hover:bg-error-container cursor-pointer"
          >
            Delete account
          </button>
        </div>
      </section>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-gutter-md"
        >
          <div className="bg-surface-container-lowest border border-outline-variant rounded-md max-w-md w-full p-gutter-lg md:p-gutter-xl shadow-xl flex flex-col gap-gutter-md">
            <h3 id="delete-modal-title" className="font-headline text-headline-sm text-primary">
              Delete your account?
            </h3>
            <p className="font-body text-body-md text-on-surface-variant">
              This permanently removes your account, all 100 puzzle submissions, proof files, and puzzle photos.
            </p>
            {deleteErr && (
              <div
                role="alert"
                className="rounded-md border border-error bg-error-container px-gutter-md py-3 text-body-md text-on-error-container"
              >
                {deleteErr}
              </div>
            )}
            <form onSubmit={handleDeleteAccount} className="flex flex-col gap-gutter-md">
              {isGoogle ? (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md font-bold text-on-surface">
                    Type DELETE to confirm
                  </span>
                  <input
                    type="text"
                    required
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="w-full min-h-tap-target px-gutter-md py-2 rounded-md border border-outline-variant"
                  />
                </label>
              ) : (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md font-bold text-on-surface">
                    Enter your password to confirm
                  </span>
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    className="w-full min-h-tap-target px-gutter-md py-2 rounded-md border border-outline-variant"
                  />
                </label>
              )}

              <div className="flex items-center justify-end gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(false)}
                  disabled={deleting}
                  className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2 rounded-md border border-outline-variant text-on-surface-variant font-label text-label-md font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center justify-center min-h-tap-target px-gutter-lg py-2 rounded-md bg-error text-on-error font-label text-label-md font-bold cursor-pointer disabled:opacity-60"
                >
                  {deleting ? "Deleting..." : "Permanently delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
