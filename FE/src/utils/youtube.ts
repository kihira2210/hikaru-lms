/**
 * YouTube link helpers shared by the video create, edit and view flows.
 */

/** Matches watch?v=, youtu.be/, embed/ and shorts/ links and captures the video ID. */
const YOUTUBE_ID_PATTERN = /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/)([\w-]{6,})/;

/**
 * Extracts the video ID from a YouTube URL.
 * @param url - Raw YouTube link typed by the user or stored by the backend.
 * @returns The video ID, or `null` when the URL is not a recognizable YouTube link.
 */
export const extractYouTubeId = (url: string): string | null => {
  const match = url.trim().match(YOUTUBE_ID_PATTERN);
  return match ? match[1] : null;
};

/**
 * Validates a YouTube URL field and returns a user-facing error message.
 * @param url - Raw YouTube link.
 * @returns An error message, or an empty string when the link is valid.
 */
export const validateYouTubeUrl = (url: string): string => {
  if (!url.trim()) return "Please paste a YouTube link.";
  if (!/^https?:\/\//i.test(url.trim()) || !extractYouTubeId(url)) return "Invalid YouTube URL.";
  return "";
};
