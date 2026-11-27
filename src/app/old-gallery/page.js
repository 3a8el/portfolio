import GalleryRing from "@/components/GalleryRing";

// The previous ring gallery, kept for comparison while the new /gallery
// is being built. Remove this route once the new page is final.
export const metadata = {
  title: "Old Gallery | My Portfolio",
};

export default function OldGalleryPage() {
  return (
    <main className="page">
      <GalleryRing />
    </main>
  );
}
