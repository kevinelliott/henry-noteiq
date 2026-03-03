import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NoteIQ — Clinical Session Notes for Therapists",
  description: "Generate professional SOAP/DAP notes in minutes, not 30. Progress intelligence, risk detection, treatment plan tracking. $15/mo vs SimplePractice $69/mo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
