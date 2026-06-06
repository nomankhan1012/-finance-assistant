import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Revonix Finance Assistant',
  description: 'Your personal AI-powered finance assistant',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
