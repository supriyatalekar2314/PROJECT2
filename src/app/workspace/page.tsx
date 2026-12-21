import React, { Suspense } from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { WorkflowWorkspace } from '@/components/WorkflowWorkspace';

async function WorkspaceContent({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const sp = await searchParams;
  return <WorkflowWorkspace initialDemo={sp.demo} />;
}

export default function WorkspacePage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-zinc-500">
              Loading workspace…
            </div>
          }
        >
          <WorkspaceContent searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
