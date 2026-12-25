/**
 * Root layout for the Trek Marathon Next.js app.
 * Provides the shared stylesheet, language provider, and header.
 */

import type { Metadata } from 'next';
import './globals.css';
import { LangProvider } from '@/components/lang-provider';
import { Header } from '@/components/header';

export const metadata: Metadata = {
  title: 'TREK — Trek Marathon Registration',
  description: 'Register for the Trek Marathon and pay with Edahabia.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <LangProvider>
          <Header />
          {children}
        </LangProvider>
      </body>
    </html>
  );
}
