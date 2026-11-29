import "./globals.css";

import NavMenu from "@/components/NavMenu";
import Footer from "@/components/Footer";
import SmoothScrollProvider from "@/providers/SmoothScrollProvider";
import TransitionProvider from "@/providers/TransitionProvider";
import { NAME } from "@/lib/site";

export const metadata = {
  title: {
    default: `${NAME} — I design with code`,
    template: `%s — ${NAME}`,
  },
  description: `Portfolio of ${NAME}, who designs with code. Selected work, services and contact.`,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,100..1000;1,9..40,100..1000&family=DM+Mono:ital,wght@0,300;0,400;0,500;1,300;1,400;1,500&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&family=DM+Serif+Display:ital@0;1&family=JetBrains+Mono:ital,wght@0,100..800;1,100..800&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.cdnfonts.com/css/pp-neue-montreal"
        />
      </head>
      <body>
        <SmoothScrollProvider>
          <TransitionProvider>
            <NavMenu />
            {children}
            <Footer />
          </TransitionProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
