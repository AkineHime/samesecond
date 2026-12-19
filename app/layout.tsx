import type { Metadata, Viewport } from 'next';
import { Berkshire_Swash, Plus_Jakarta_Sans } from 'next/font/google';
import { Glass } from '@/components/glass';
import './globals.css';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font' });
const display = Berkshire_Swash({ subsets: ['latin'], weight: '400', variable: '--font-display' });

export const metadata: Metadata = {
  title: 'Samesecond: watch videos together',
  description: 'Open a room, share the link, and watch the same video at the same moment as your friends.',
};
export const viewport: Viewport = { themeColor: '#2a7fc4' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${font.variable} ${display.variable}`}>
      <body>
        <Glass />
        {children}
      </body>
    </html>
  );
}
