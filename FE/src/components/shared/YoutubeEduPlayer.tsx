import { useEffect, useRef } from "react";

interface Props {
  videoId: string;
  quality: string;
  speed: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type YouTubeWindow = Window & { YT?: any; onYouTubeIframeAPIReady?: () => void };

let apiPromise: Promise<any> | null = null;

/**
 * Loads the YouTube IFrame API once and resolves when `YT.Player` is usable.
 * Chains any pre-existing `onYouTubeIframeAPIReady` handler instead of overwriting it.
 * @returns A promise resolving to the global `YT` namespace.
 */
const loadYouTubeApi = (): Promise<any> => {
  const win = window as YouTubeWindow;
  if (win.YT?.Player) return Promise.resolve(win.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve) => {
    // 1. Hook the global ready callback the API invokes after it finishes loading
    const previousReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      resolve(win.YT);
    };

    // 2. Inject the script only if no other component already did
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.body.appendChild(tag);
    }
  });
  return apiPromise;
};

/**
 * Responsive (16:9) YouTube player with education-friendly player parameters.
 * @param props - Video ID, preferred playback quality and playback speed.
 */
export default function YouTubeEduPlayer({ videoId, quality, speed }: Props) {
  const playerRef = useRef<any>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef({ quality, speed });
  settingsRef.current = { quality, speed };

  // Create the player once the API is ready; recreate it whenever the video changes
  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current;
    if (!host) return;

    // 1. YT.Player replaces its target element with an iframe, so give it a
    //    non-React child to avoid breaking React's DOM reconciliation
    const target = document.createElement("div");
    host.appendChild(target);

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      // 2. Instantiate the player sized to fill the 16:9 wrapper
      playerRef.current = new YT.Player(target, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: {
          modestbranding: 1,
          rel: 0,
          controls: 1,
          playsinline: 1,
          iv_load_policy: 3,
          disablekb: 0,
          origin: window.location.origin,
          widget_referrer: window.location.origin,
        },
        events: {
          onReady: (e: any) => {
            try {
              e.target.setPlaybackRate(settingsRef.current.speed);
              e.target.setPlaybackQuality(settingsRef.current.quality);
            } catch {
              /* Quality/speed hints are best-effort only. */
            }
          },
        },
      });
    });

    // 3. Tear down the player and its iframe on unmount or video change
    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        /* The iframe may already be detached. */
      }
      playerRef.current = null;
      host.innerHTML = "";
    };
  }, [videoId]);

  // Apply quality changes to a live player
  useEffect(() => {
    try {
      playerRef.current?.setPlaybackQuality?.(quality);
    } catch {
      /* Best-effort only. */
    }
  }, [quality]);

  // Apply speed changes to a live player
  useEffect(() => {
    try {
      playerRef.current?.setPlaybackRate?.(speed);
    } catch {
      /* Best-effort only. */
    }
  }, [speed]);

  return (
    <div
      ref={hostRef}
      className="w-full"
      style={{ position: "relative", aspectRatio: "16 / 9", backgroundColor: "#000", overflow: "hidden" }}
      data-testid="youtube-player"
    />
  );
}
/* eslint-enable @typescript-eslint/no-explicit-any */
