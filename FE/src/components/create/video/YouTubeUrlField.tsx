import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import YouTubeEduPlayer from "../../shared/YoutubeEduPlayer";
import { extractYouTubeId } from "../../../utils/youtube";

interface YouTubeUrlFieldProps {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

/**
 * Required YouTube link input with inline validation message and a live player preview.
 * Shared by the video create and edit flows.
 * @param props - Current URL, validation error and change handler.
 */
export default function YouTubeUrlField({ value, error, onChange }: YouTubeUrlFieldProps) {
  const videoId = extractYouTubeId(value);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>
          YouTube Link <span style={{ color: "red" }}>*</span>
        </Label>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`h-[60px] rounded-[12px] ${error ? "border-red-500" : ""}`}
          placeholder="Paste YouTube URL (e.g. https://www.youtube.com/watch?v=...)"
          data-testid="video-youtube-url-input"
        />
        {error && (
          <p style={{ color: "red" }} data-testid="video-youtube-url-error">
            {error}
          </p>
        )}
      </div>

      {videoId && (
        <div className="p-4 border rounded-[12px] bg-gray-50" data-testid="video-youtube-preview">
          <p className="font-medium mb-2">YouTube Preview</p>
          {/* Explicit 16:9 black frame so the preview never collapses to 0px while the player loads */}
          <div
            className="w-full overflow-hidden"
            style={{ aspectRatio: "16 / 9", borderRadius: "12px", backgroundColor: "#000" }}
          >
            <YouTubeEduPlayer key={videoId} videoId={videoId} quality="hd720" speed={1} />
          </div>
        </div>
      )}
    </div>
  );
}
