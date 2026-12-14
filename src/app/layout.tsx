import type { Metadata } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'LogoMaker — Create Your Brand Identity in Seconds',
  description:
    'Modern template-based logo generator with 42 dynamic vector templates, high-resolution transparent PNG export, real SVG conversion, and Uzbek Telegram Bot integration.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#05050a] text-slate-100 antialiased selection:bg-violet-500/30 selection:text-violet-200">
        {/* Ambient background purple & blue gradient glows */}
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-violet-600/20 blur-[140px]" />
          <div className="absolute right-[-10%] top-[18%] h-[460px] w-[460px] rounded-full bg-blue-600/15 blur-[140px]" />
          <div className="absolute bottom-[-12%] left-[25%] h-[420px] w-[420px] rounded-full bg-indigo-600/15 blur-[150px]" />
        </div>

        <div className="flex min-h-screen flex-col">
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
