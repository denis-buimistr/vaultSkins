import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Unbounded } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { Footer } from '@/components/Footer';
import { Header, MobileNav } from '@/components/Header';
import { LiveTicker } from '@/components/LiveTicker';
import { Providers } from '@/components/Providers';
import './globals.css';

const unbounded = Unbounded({ subsets: ['latin', 'cyrillic'], variable: '--font-unbounded', weight: ['500', '700'] });
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin', 'cyrillic'], variable: '--font-jetbrains', weight: ['400', '600', '700'] });

export const metadata: Metadata = {
  title: { default: 'Vault — CS2 cases with open odds', template: '%s · Vault' },
  description: 'Open CS2 cases with published odds, live RTP and provably fair results you can verify yourself.',
};

export const viewport: Viewport = { themeColor: '#05070a', viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${unbounded.variable} ${inter.variable} ${mono.variable}`}>
      <body className="min-h-dvh pb-24 md:pb-0">
        <div className="ambient" aria-hidden />
        <NextIntlClientProvider>
          <Providers>
            <Header />
            <LiveTicker />
            <main className="mx-auto max-w-7xl px-4 pt-5 sm:pt-8">{children}</main>
            <Footer />
            <MobileNav />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
