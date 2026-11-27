import AboutPortrait from "@/components/AboutPortrait";
import { AboutStory, AboutPrinciples, AboutChangelog } from "@/components/AboutSections";
import PixelExit from "@/components/PixelExit";

// The previous cinematic About page now lives at /old-about.
export const metadata = {
  title: "About | My Portfolio",
};

export default function AboutPage() {
  return (
    <main className="page">
      <AboutPortrait />
      <AboutStory />
      <AboutPrinciples />
      <AboutChangelog />
      {/* must stay last: dissolves the page into the fixed footer */}
      <PixelExit />
    </main>
  );
}
