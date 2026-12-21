import React from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from './ui/BrandLogo';

export function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white/70 no-print">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <BrandLogo size="sm" />
            <p className="mt-2 text-sm text-zinc-500">
              Clarity Before Code. <span className="font-medium text-zinc-700">No Quote, No Claim.</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm text-zinc-600">
            <Link href="/dashboard" className="hover:text-[#0f4c5c]">
              Dashboard
            </Link>
            <Link href="/workspace" className="hover:text-[#0f4c5c]">
              New Brief
            </Link>
            <Link href="/workspace?demo=bakery" className="hover:text-[#0f4c5c]">
              Bakery Demo
            </Link>
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              Drafts stay in your browser
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
