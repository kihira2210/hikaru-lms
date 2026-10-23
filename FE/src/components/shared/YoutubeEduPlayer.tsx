import { useEffect, useRef } from "react";

interface Props {
  videoId: string;
  quality: string;
  speed: number;
}

export default function YouTubeEduPlayer({ videoId, quality, speed }: Props) {
  // --- REFS ---
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // --- EFFECTS ---
  
  // 1. Load YouTube Iframe API once
  useEffect(() => {
    // Check if API script is already loaded
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).YT) return;

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.body.appendChild(tag);
  }, []);

  // 2. Initialize Player
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (!(window as any).YT || !(window as any).YT.Player) return;

    if (playerRef.current) playerRef.current.destroy();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    playerRef.current = new (window as any).YT.Player(containerRef.current!, {
      videoId,
      playerVars: {
        modestbranding: 1,
        rel: 0,
        controls: 1,
        playsinline: 1,
        iv_load_policy: 3,
        autohide: 1,
        disablekb: 0,
        origin: window.location.origin,
        widget_referrer: window.location.origin,
        edu: 1, // Special flag for Education Player if supported
      },
      events: {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onReady: (e: any) => {
          e.target.setPlaybackRate(speed);
          try {
            e.target.setPlaybackQuality(quality);
          } catch { }
        },
      },
    });

    return () => {
      if (playerRef.current) playerRef.current.destroy();
    };
  }, [videoId]);

  // 3. Update Quality
  useEffect(() => {
    if (playerRef.current) {
      try {
        playerRef.current.setPlaybackQuality(quality);
      } catch {}
    }
  }, [quality]);

  // 4. Update Speed
  useEffect(() => {
    if (playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(speed);
      } catch {}
    }
  }, [speed]);

  // --- RENDER ---
  return (
    <div className="w-full">
      <div ref={containerRef} className="w-full h-full rounded-[12px]" style={{ minHeight: "80vh" }}></div>
    </div>
  );
}