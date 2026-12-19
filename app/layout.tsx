import type { Metadata, Viewport } from 'next';
import { Roboto_Slab } from 'next/font/google';
import { Glass } from '@/components/glass';
import './globals.css';

const font = Roboto_Slab({ subsets: ['latin'], variable: '--font' });

export const metadata: Metadata = {
  title: 'Samesecond: watch videos together',
  description: 'Open a room, share the link, and watch the same video at the same moment as your friends.',
};
export const viewport: Viewport = { themeColor: '#4d4844' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <Glass />
        {children}
      </body>
    </html>
  );
}
