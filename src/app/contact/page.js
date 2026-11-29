import ContactBrief from "@/components/ContactBrief";
import PixelExit from "@/components/PixelExit";

export const metadata = {
  title: "Contact",
};

export default function ContactPage() {
  return (
    <main className="page">
      <ContactBrief />
      {/* must stay last: dissolves the page into the fixed footer */}
      <PixelExit />
    </main>
  );
}
