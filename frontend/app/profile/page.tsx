"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Camera,
  Clock,
  Eye,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Shield,
  User,
  Video,
  type LucideIcon,
} from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { StatTile, type StatTileProps } from "@/components/StatTile";
import { Navbar } from "@/components/ui/Navbar";
import { useAuth, api } from "@/lib/AuthContext";
import { getApiErrorMessage } from "@/lib/apiError";
import { getAvatarUrl } from "@/lib/avatar";

const MAX_BIO_LENGTH = 500;
const MAX_USERNAME_LENGTH = 30;

interface AccountDetail {
  label: string;
  value: string;
  icon: LucideIcon;
}

// "3h 25m", or "25m" under an hour
function formatDuration(milliseconds: number): string {
  const hours = Math.floor(milliseconds / 3600000);
  const minutes = Math.floor((milliseconds % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// "admin" -> "Admin"
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "November 2025"
function formatMonthAndYear(isoDate: string | undefined): string {
  if (!isoDate) return "N/A";
  return new Date(isoDate).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

// "Nov 28, 2025"
function formatFullDate(isoDate: string | undefined): string {
  if (!isoDate) return "N/A";
  return new Date(isoDate).toLocaleDateString(undefined, {
    dateStyle: "medium",
  });
}

const Profile = () => {
  const { logout } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({ username: "", bio: "" });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreviewUrl(null);
      return;
    }

    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreviewUrl(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  const profileQuery = useQuery({
    queryKey: ["profile"],
    queryFn: () => api.get("/api/auth/me").then((response) => response.data.user),
  });

  const statsQuery = useQuery({
    queryKey: ["profile-stats"],
    queryFn: () =>
      api.get("/api/auth/me/stats").then((response) => response.data.stats),
  });

  const profile = profileQuery.data;
  const stats = statsQuery.data;
  const isLoading = profileQuery.isLoading || statsQuery.isLoading;

  const startEditing = () => {
    setEditForm({ username: profile.username, bio: profile.bio || "" });
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    setEditError(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
    setEditError(null);
  };

  const handleAvatarChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;
    if (!selectedFile.type.startsWith("image/")) {
      setEditError("Please select a valid image file.");
      return;
    }
    setEditError(null);
    setAvatarFile(selectedFile);
  };

  const saveProfile = async () => {
    setIsSaving(true);
    setEditError(null);
    try {
      const formData = new FormData();
      formData.append("username", editForm.username);
      formData.append("bio", editForm.bio);
      if (avatarFile) formData.append("avatar", avatarFile);
      await api.put("/api/auth/me", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["profile-stats"] });
      setIsEditing(false);
      setAvatarFile(null);
      setAvatarPreviewUrl(null);
    } catch (error: any) {
      setEditError(getApiErrorMessage(error, "Failed to save changes"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const statTiles: StatTileProps[] = stats
    ? [
        {
          label: "Streams",
          value: stats.totalStreams.toLocaleString(),
          icon: Video,
          color: "red",
        },
        {
          label: "Total views",
          value: stats.totalViews.toLocaleString(),
          icon: Eye,
          color: "blue",
        },
        {
          label: "Time streamed",
          value: formatDuration(stats.totalStreamTime),
          icon: Clock,
          color: "green",
        },
        {
          label: "Chat messages",
          value: stats.totalChatMessages.toLocaleString(),
          icon: MessageSquare,
          color: "amber",
        },
      ]
    : [];

  const accountDetails: AccountDetail[] = profile
    ? [
        { label: "Username", value: profile.username, icon: User },
        { label: "Email", value: profile.email, icon: Mail },
        { label: "Role", value: capitalize(profile.role || "user"), icon: Shield },
        {
          label: "Member since",
          value: formatFullDate(profile.createdAt),
          icon: Calendar,
        },
      ]
    : [];

  return (
    <div className="flex h-screen flex-col bg-background">
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <div className="hidden lg:block">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {profileQuery.error ? (
              <div className="py-12 text-center">
                <p className="text-lg text-accent-red">Failed to load profile</p>
                <button
                  type="button"
                  onClick={() => profileQuery.refetch()}
                  className="btn-primary mt-4 rounded-lg px-4 py-2"
                >
                  Retry
                </button>
              </div>
            ) : isLoading ? (
              <div className="space-y-6">
                <div className="overflow-hidden rounded-2xl border border-border bg-surface">
                  <div className="shimmer h-28 sm:h-36" />
                  <div className="flex flex-col items-center gap-3 px-4 pb-6 sm:flex-row sm:px-8">
                    <div className="shimmer -mt-12 h-24 w-24 rounded-full border-4 border-surface sm:h-28 sm:w-28" />
                    <div className="w-full flex-1 space-y-2 sm:pt-4">
                      <div className="shimmer mx-auto h-5 w-40 rounded sm:mx-0" />
                      <div className="shimmer mx-auto h-4 w-56 rounded sm:mx-0" />
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, skeletonIndex) => (
                    <div key={skeletonIndex} className="shimmer h-28 rounded-xl" />
                  ))}
                </div>
                <div className="shimmer h-48 rounded-2xl" />
              </div>
            ) : profile ? (
              <>
                {/* Header: banner, avatar, name, actions */}
                <section className="mb-6 overflow-hidden rounded-2xl border border-border bg-surface">
                  <div className="h-28 bg-linear-to-r from-primary/50 via-accent-blue/20 to-elevated sm:h-36" />

                  <div className="px-4 pb-6 sm:px-8">
                    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
                      <img
                        src={getAvatarUrl(profile.avatar, profile.username)}
                        alt={profile.username}
                        className="-mt-12 h-24 w-24 flex-shrink-0 rounded-full border-4 border-surface bg-elevated object-cover sm:-mt-14 sm:h-28 sm:w-28"
                      />

                      <div className="min-w-0 flex-1 text-center sm:text-left">
                        <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                          <h1 className="truncate text-2xl font-extrabold text-text-primary sm:text-3xl">
                            {profile.username}
                          </h1>
                          <span className="rounded-full bg-accent-blue/10 px-2.5 py-0.5 text-xs font-medium capitalize text-accent-blue">
                            {profile.role || "user"}
                          </span>
                        </div>
                        <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-text-tertiary sm:justify-start">
                          <Mail className="h-4 w-4 flex-shrink-0" />
                          <span className="truncate">{profile.email}</span>
                        </p>
                      </div>

                      <div className="flex w-full gap-2 sm:w-auto">
                        <button
                          type="button"
                          onClick={startEditing}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-elevated px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:border-border-hover sm:flex-none"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit profile
                        </button>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-accent-red/30 px-4 py-2 text-sm font-semibold text-accent-red transition-colors hover:bg-accent-red/10 sm:flex-none"
                        >
                          <LogOut className="h-4 w-4" />
                          Log out
                        </button>
                      </div>
                    </div>

                    {profile.bio ? (
                      <p className="mt-4 whitespace-pre-line break-words text-center text-sm text-text-secondary sm:text-left">
                        {profile.bio}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={startEditing}
                        className="mx-auto mt-4 block text-sm text-text-muted transition-colors hover:text-accent-blue sm:mx-0"
                      >
                        + Add a bio
                      </button>
                    )}

                    <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm sm:justify-start">
                      <span>
                        <strong className="text-text-primary">
                          {(profile.stats?.followers || 0).toLocaleString()}
                        </strong>{" "}
                        <span className="text-text-tertiary">followers</span>
                      </span>
                      <span>
                        <strong className="text-text-primary">
                          {(profile.stats?.following || 0).toLocaleString()}
                        </strong>{" "}
                        <span className="text-text-tertiary">following</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-text-tertiary">
                        <Calendar className="h-4 w-4" />
                        Joined {formatMonthAndYear(profile.createdAt)}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Streaming stats */}
                {statTiles.length > 0 && (
                  <section className="mb-6">
                    <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-text-tertiary">
                      Streaming stats
                    </h2>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                      {statTiles.map((statTile) => (
                        <StatTile key={statTile.label} {...statTile} />
                      ))}
                    </div>
                  </section>
                )}

                {/* Account details */}
                <section className="rounded-2xl border border-border bg-surface p-4 sm:p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-bold text-text-primary">
                      Account details
                    </h2>
                    <button
                      type="button"
                      onClick={startEditing}
                      className="text-sm text-accent-blue transition-colors hover:text-accent-hover"
                    >
                      Edit
                    </button>
                  </div>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {accountDetails.map((accountDetail) => {
                      const DetailIcon = accountDetail.icon;
                      return (
                        <div
                          key={accountDetail.label}
                          className="flex items-center gap-3 rounded-xl bg-elevated/50 p-3"
                        >
                          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-surface text-text-tertiary">
                            <DetailIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <dt className="text-xs text-text-muted">
                              {accountDetail.label}
                            </dt>
                            <dd className="truncate text-sm font-medium text-text-primary">
                              {accountDetail.value}
                            </dd>
                          </div>
                        </div>
                      );
                    })}
                  </dl>
                </section>
              </>
            ) : null}
          </div>
        </main>
      </div>

      {/* Edit profile dialog */}
      {isEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-profile-title"
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-card"
          >
            <h2
              id="edit-profile-title"
              className="text-lg font-bold text-text-primary"
            >
              Edit profile
            </h2>
            <p className="mb-5 mt-1 text-sm text-text-tertiary">
              Change how others see you.
            </p>

            <div className="space-y-4">
              <div className="flex flex-col items-center gap-2">
                <label className="group relative h-24 w-24 cursor-pointer">
                  <img
                    src={
                      avatarPreviewUrl ||
                      getAvatarUrl(profile.avatar, profile.username)
                    }
                    alt="Avatar"
                    className="h-24 w-24 rounded-full border-2 border-border object-cover"
                  />
                  <span className="absolute inset-0 rounded-full bg-black/40 opacity-0 transition-opacity group-hover:opacity-100" />
                  {/* Always visible, so touch screens (no hover) see it too */}
                  <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white ring-2 ring-surface">
                    <Camera className="h-4 w-4" />
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarChange}
                  />
                </label>
                <p className="text-xs text-text-muted">Tap the photo to change it</p>
              </div>

              <div>
                <label
                  htmlFor="edit-profile-username"
                  className="mb-1.5 block text-sm font-medium text-text-secondary"
                >
                  Username
                </label>
                <input
                  id="edit-profile-username"
                  type="text"
                  value={editForm.username}
                  onChange={(event) =>
                    setEditForm((previousForm) => ({
                      ...previousForm,
                      username: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-elevated/60 px-3 py-2.5 text-sm text-text-primary transition focus:border-primary focus:outline-none"
                  maxLength={MAX_USERNAME_LENGTH}
                />
              </div>

              <div>
                <label
                  htmlFor="edit-profile-bio"
                  className="mb-1.5 block text-sm font-medium text-text-secondary"
                >
                  Bio
                </label>
                <textarea
                  id="edit-profile-bio"
                  value={editForm.bio}
                  onChange={(event) =>
                    setEditForm((previousForm) => ({
                      ...previousForm,
                      bio: event.target.value,
                    }))
                  }
                  rows={3}
                  className="w-full resize-none rounded-lg border border-border bg-elevated/60 px-3 py-2.5 text-sm text-text-primary transition focus:border-primary focus:outline-none"
                  maxLength={MAX_BIO_LENGTH}
                  placeholder="Tell people about yourself..."
                />
                <p className="mt-1 text-right text-xs text-text-muted">
                  {editForm.bio.length}/{MAX_BIO_LENGTH}
                </p>
              </div>

              {editError && <p className="text-sm text-accent-red">{editError}</p>}
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={cancelEditing}
                className="flex-1 rounded-lg border border-border bg-surface py-2.5 text-sm font-semibold text-text-primary transition hover:border-border-hover hover:bg-elevated"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveProfile}
                disabled={isSaving || !editForm.username.trim()}
                className="btn-primary flex-1 rounded-lg py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
              >
                {isSaving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
