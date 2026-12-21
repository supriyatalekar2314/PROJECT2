import React from 'react';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { WorkflowWorkspace } from '@/components/WorkflowWorkspace';

export default async function DraftWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        <WorkflowWorkspace draftId={id} />
      </main>
      <Footer />
    </div>
  );
}
