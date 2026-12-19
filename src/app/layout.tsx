import type { Metadata } from "next";
import { Gelasio, PT_Sans, Red_Hat_Mono } from "next/font/google";
import "./globals.css";

const gelasio = Gelasio({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-gelasio",
});

const ptSans = PT_Sans({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-pt-sans",
});

const redHatMono = Red_Hat_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-red-hat-mono",
});

export const metadata: Metadata = {
  title: "Billionaire by Sudoku — Win $1 BILLION Free to Play",
  description:
    "Solve 100 Sudoku puzzles online free to play for the $1 BILLION grand prize, or own the printed book to earn $1,000 for each puzzle you match.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${gelasio.variable} ${ptSans.variable} ${redHatMono.variable}`}
    >
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        />
      </head>
      <body className="bg-surface text-on-surface font-body min-h-screen flex flex-col antialiased">
        {children}
      </body>
    </html>
  );
}
