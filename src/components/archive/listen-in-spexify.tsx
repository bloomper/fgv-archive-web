import { getTranslations } from "next-intl/server";
import { Music } from "lucide-react";
import { getSpexifyTracks } from "@/lib/archive/archive.server";
import { getApplications } from "@/utils/applications.server";

/**
 * Links to the albums in Spexify with a published recording of the number, for users who also have access to Spexify
 * (the application switcher's rule). Nothing for others, without a recording, or while Spexify is unavailable. Rendered
 * in a Suspense boundary, so that a slow Spexify never holds the page up.
 */
export async function ListenInSpexify({ numberId }: { numberId: string }) {
  const spexify = (await getApplications()).find((application) => application.id === "spexify");

  if (!spexify) {
    return null;
  }

  const tracks = await getSpexifyTracks(numberId);
  const albums = new Map(tracks.map((track) => [track.albumId, track.albumTitle]));

  if (albums.size === 0) {
    return null;
  }

  const t = await getTranslations("ArrangementPage");

  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {[...albums].map(([id, title]) => (
        <a
          key={id}
          href={`${spexify.url}/albums/${id}`}
          target="_blank"
          rel="noopener noreferrer"
          data-umami-event="listen-in-spexify"
          className="text-link hover:text-link/80 inline-flex items-center gap-1"
        >
          <Music
            className="size-3.5"
            aria-hidden
          />
          {t("listenInSpexify", { album: title })}
        </a>
      ))}
    </p>
  );
}
