import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flapy Poop",
  description: "A flappy bird game where the bird is a piece of poop",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
