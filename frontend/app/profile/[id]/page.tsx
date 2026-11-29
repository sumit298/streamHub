"use client";

import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Eye,
  Pencil,
  UserMinus,
  UserPlus,
  Video,
} from "lucide-react";
import { StatTile, type StatTileProps } from "@/components/StatTile";
import { api, useAuth } from "@/lib/AuthContext";
import { Navbar } from "@/components/ui/Navbar";
import { Sidebar } from "@/components/Sidebar";
import { getAvatarUrl } from "@/lib/avatar";
import { getUserId } from "@/lib/notifications/hooks";
import { cn } from "@/lib/utils";

interface UserProfile {
  _id: string;
  username: string;
  avatar?: string;
  bio: string;
  stats?: {
    followers: number;
    following: number;
    totalStreams: number;
    totalViews: number;
  };
  createdAt?: string;
  email: string;
}

// "November 2025"
function formatMonthAndYear(isoDate: string | undefined): string {
  if (!isoDate) return "N/A";
  return new Date(isoDate).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export default function UserProfilePage() {
  const params = useParams();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const profileUserId = String(params.id);

  const profileQuery = useQuery<UserProfile>({
    queryKey: ["user-profile", profileUserId],
    queryFn: () =>
      api
        .get(`/api/users/${profileUserId}`)
        .then((response) => response.data.user),
  });

  const followQuery = useQuery<{ isFollowing: boolean }>({
    queryKey: ["is-following", profileUserId],
    queryFn: () =>
      api
        .get(`/api/users/${profileUserId}/is-following`)
        .then((response) => response.data),
    enabled: Boolean(currentUser),
  });

  const isFollowing = followQuery.data?.isFollowing ?? false;

  const followMutation = useMutation({
    mutationFn: () =>
      isFollowing
        ? api.delete(`/api/users/${profileUserId}/follow`)
        : api.post(`/api/users/${profileUserId}/follow`),
    // Reload the follow state and the profile, so the follower count updates too
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["is-following", profileUserId] });
      queryClient.invalidateQueries({ queryKey: ["user-profile", profileUserId] });
    },
  });

  const handleFollow = () => {
    if (!currentUser) {
      router.push("/login");
      return;
    }
    followMutation.mutate();
  };

  const profile = profileQuery.data;
  // The user object may carry its id as "id" or "_id"
  const isOwnProfile = getUserId(currentUser) === profileUserId;

  const statTiles: StatTileProps[] = profile
    ? [
        {
          label: "Streams",
          value: (profile.stats?.totalStreams || 0).toLocaleString(),
          icon: Video,
          color: "red",
        },
        {
          label: "Total views",
          value: (profile.stats?.totalViews || 0).toLocaleString(),
          icon: Eye,
          color: "blue",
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
            {profileQuery.isLoading ? (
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
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="shimmer h-28 rounded-xl" />
                  <div className="shimmer h-28 rounded-xl" />
                </div>
              </div>
            ) : !profile ? (
              <div className="flex flex-col items-center py-16 text-center">
                <UserMinus className="mb-3 h-10 w-10 text-text-muted" />
                <p className="text-lg text-text-tertiary">User not found</p>
                <button
                  type="button"
                  onClick={() => router.push("/browse")}
                  className="mt-3 text-sm text-accent-blue transition-colors hover:text-accent-hover"
                >
                  Browse streams
                </button>
              </div>
            ) : (
              <>
                {/* Header: banner, avatar, name, follow button */}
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
                        <h1 className="truncate text-2xl font-extrabold text-text-primary sm:text-3xl">
                          {profile.username}
                        </h1>
                        {isOwnProfile && (
                          <p className="mt-1 truncate text-sm text-text-tertiary">
                            {profile.email}
                          </p>
                        )}
                      </div>

                      {isOwnProfile ? (
                        <button
                          type="button"
                          onClick={() => router.push("/profile")}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-elevated px-4 py-2 text-sm font-semibold text-text-primary transition-colors hover:border-border-hover sm:w-auto"
                        >
                          <Pencil className="h-4 w-4" />
                          Edit profile
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleFollow}
                          disabled={followMutation.isPending}
                          className={cn(
                            "flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition disabled:opacity-50 sm:w-auto",
                            isFollowing
                              ? "border border-border bg-elevated text-text-primary hover:border-accent-red/40 hover:text-accent-red"
                              : "btn-primary",
                          )}
                        >
                          {isFollowing ? (
                            <UserMinus className="h-4 w-4" />
                          ) : (
                            <UserPlus className="h-4 w-4" />
                          )}
                          {followMutation.isPending
                            ? "Saving..."
                            : isFollowing
                              ? "Unfollow"
                              : "Follow"}
                        </button>
                      )}
                    </div>

                    {profile.bio && (
                      <p className="mt-4 whitespace-pre-line break-words text-center text-sm text-text-secondary sm:text-left">
                        {profile.bio}
                      </p>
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
                <section>
                  <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-text-tertiary">
                    Streaming stats
                  </h2>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {statTiles.map((statTile) => (
                      <StatTile key={statTile.label} {...statTile} />
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
