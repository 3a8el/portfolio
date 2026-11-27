import PixelGallery from "@/components/PixelGallery";

// The previous ring gallery now lives at /old-gallery.
export const metadata = {
  title: "Gallery | My Portfolio",
};

export default function GalleryPage() {
  return (
    <main className="page">
      <PixelGallery />
    </main>
  );
}
