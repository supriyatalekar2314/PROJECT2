import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'BriefReady — Clarity Before Code. No Quote, No Claim.',
  description:
    'Turn messy client messages into evidence-locked project briefs. Deterministic character-offset verification, vague/missing detection, readiness checklists, and prioritised questions.',
  openGraph: {
    title: 'BriefReady — Clarity Before Code. No Quote, No Claim.',
    description:
      'Evidence-locked AI project brief verifier. Every confirmed fact requires an exact source quote and character offset.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#faf9f6] text-[#111827] selection:bg-[#0f4c5c]/15 selection:text-[#0f4c5c]">
        {children}
      </body>
    </html>
  );
}
