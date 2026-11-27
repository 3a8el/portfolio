import Hero from "@/components/HeroCode";
import SelectedWork from "@/components/SelectedWork";
import Process from "@/components/Process";
import Services from "@/components/Services";
import GlobeSection from "@/components/GlobeSection";
import PixelExit from "@/components/PixelExit";

// Previous sections (kept for reference, not rendered):
// import Manifesto from "@/components/Manifesto";
// import WorkTeaser from "@/components/WorkTeaser";

export default function Home() {
  return (
    <main className="page">
      <Hero />
      <SelectedWork />
      <Process />
      <Services />
      <GlobeSection />
      {/* must stay last: dissolves the page into the fixed footer */}
      <PixelExit />
    </main>
  );
}
