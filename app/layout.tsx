import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./game-presentation.css";

export const metadata: Metadata = {
  title: "Trivia Time",
  description: "A family trivia board game for your TV and phones.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
