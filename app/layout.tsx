import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import './globals.css';

const font = Figtree({ subsets: ['latin'], variable: '--font' });

export const metadata: Metadata = {
  title: 'Samesecond: watch videos together',
  description: 'Open a room, share the link, and watch the same video at the same moment as your friends.',
};
export const viewport: Viewport = { themeColor: '#2a7fc4' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>{children}</body>
    </html>
  );
}
