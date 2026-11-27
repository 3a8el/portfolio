import AboutHero from "@/components/AboutHero";

// The previous (cinematic) About page, kept for comparison while the new
// /about is being built. Remove this route once the new page is final.
export const metadata = {
  title: "Old About | My Portfolio",
};

export default function OldAboutPage() {
  return (
    <main className="page">
      <AboutHero />
    </main>
  );
}
