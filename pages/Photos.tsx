import { Nav } from "@/components/Nav";
import { PhotoScrapbook } from "@/components/photos/PhotoScrapbook";
import { SeasonalOverlay } from "@/components/SeasonalOverlay";

export function Photos() {
  return (
    <div data-backdrop className="photos-page" style={{ minHeight: "100vh", position: "relative", overflowX: "hidden", background: "var(--background)" }}>
      <Nav />
      <PhotoScrapbook backdrop={<SeasonalOverlay />} />
    </div>
  );
}
