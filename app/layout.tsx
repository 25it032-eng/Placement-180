
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Placement 180 | Your preparation cockpit",
  description: "A private 180-day placement preparation workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
