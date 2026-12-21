import { getChecklist } from './checklists';
import type { BriefDraft } from './types';

function statusLabel(status: string): string {
  switch (status) {
    case 'confirmed':
      return 'Confirmed (Verified Quote)';
    case 'user_edited':
      return 'Confirmed (Manually Edited)';
    case 'vague':
      return 'Vague — Needs Clarification';
    default:
      return 'To be confirmed';
  }
}

export function formatClientQuestionsMessage(draft: BriefDraft): string {
  const included = draft.questions.filter((q) => q.included).slice(0, 7);
  if (included.length === 0) {
    return `Hi ${draft.clientName},\n\nThanks for sharing the details for "${draft.title}". Everything needed to prepare a quote looks clear!\n\nBest,`;
  }

  const lines = [
    `Hi ${draft.clientName},`,
    '',
    `Thanks for reaching out about "${draft.title}"! To make sure our quote and timeline are accurate with no surprises, could you confirm these ${included.length} quick details?`,
    '',
    ...included.map(
      (q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.question}`
    ),
    '',
    'Once we have these confirmed, we will send over a clear scope and estimate.',
    '',
    'Best,',
  ];
  return lines.join('\n');
}

export function formatBriefMarkdown(draft: BriefDraft): string {
  const checklist = getChecklist(draft.projectType);
  const includedQuestions = draft.questions.filter((q) => q.included).slice(0, 7);

  const lines: string[] = [
    `# ${draft.title}`,
    '',
    `> **BriefReady Verification Report** — *Clarity Before Code. No Quote, No Claim.*`,
    '',
    `- **Client:** ${draft.clientName}`,
    `- **Project Type:** ${checklist.name}`,
    `- **Readiness Score:** ${draft.readiness.score}/100 (${draft.readiness.label})`,
    `- **Analysis Mode:** ${draft.mode === 'ai_verified' ? 'AI Verified + Evidence Lock' : 'Deterministic Rule-Only Engine'}`,
    `- **Verified Quotes:** ${draft.readiness.verifiedQuotesCount}`,
    `- **Last Updated:** ${new Date(draft.updatedAt).toLocaleString()}`,
    '',
    '## Readiness Breakdown',
    '',
    '| Confirmed | User-Edited | Vague | To Be Confirmed |',
    '| :---: | :---: | :---: | :---: |',
    `| ${draft.readiness.confirmedCount} | ${draft.readiness.userEditedCount} | ${draft.readiness.vagueCount} | ${draft.readiness.missingCount} |`,
    '',
    '## Verified Brief Fields',
    '',
  ];

  for (const field of draft.fields) {
    lines.push(`### ${field.label} — ${statusLabel(field.status)}`);
    lines.push(`- **Category:** ${field.category} · **Priority:** ${field.priority.toUpperCase()}`);
    lines.push(`- **Value:** ${field.value ?? 'To be confirmed'}`);
    if (field.evidence.length > 0) {
      lines.push('- **Evidence Citations:**');
      for (const ev of field.evidence) {
        lines.push(
          `  - \`${ev.sourceId}\` [${ev.start}–${ev.end}] ${ev.verified ? 'Verified' : 'Unverified'}: "${ev.quote}"`
        );
      }
    } else {
      lines.push('- **Evidence Citations:** None yet (kept as To be confirmed).');
    }
    if (field.vagueNotes) {
      lines.push(`- **Clarity Note:** ${field.vagueNotes}`);
    }
    if (field.userNote) {
      lines.push(`- **Team Note:** ${field.userNote}`);
    }
    lines.push('');
  }

  const unresolvedVague = draft.vagueFlags.filter((v) => !v.resolved);
  if (unresolvedVague.length > 0) {
    lines.push('## Flagged Vague Phrases');
    lines.push('');
    for (const v of unresolvedVague) {
      lines.push(
        `- **"${v.term}"** (\`${v.citation.sourceId}\` [${v.citation.start}–${v.citation.end}]): ${v.reason}`
      );
    }
    lines.push('');
  }

  lines.push(`## Prioritised Client Questions (${includedQuestions.length}/7 max)`);
  lines.push('');
  if (includedQuestions.length === 0) {
    lines.push('No open clarification questions.');
  } else {
    includedQuestions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.priority.toUpperCase()}]** ${q.question}`);
      lines.push(`   - *Why it matters:* ${q.whyItMatters}`);
    });
  }
  lines.push('');

  if (draft.customNotes.trim()) {
    lines.push('## Internal Notes');
    lines.push('');
    lines.push(draft.customNotes.trim());
    lines.push('');
  }

  lines.push('## Original Sources');
  lines.push('');
  for (const src of draft.sources) {
    lines.push(`### ${src.id} — ${src.label}`);
    lines.push('```text');
    lines.push(src.text);
    lines.push('```');
    lines.push('');
  }

  if (draft.changeLog.length > 0) {
    lines.push('## Change Log');
    lines.push('');
    for (const entry of draft.changeLog.slice(0, 20)) {
      lines.push(
        `- \`${new Date(entry.timestamp).toLocaleString()}\` **${entry.fieldLabel}** (${entry.sourceLabel}): ${entry.summary}`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'briefready-export'
  );
}

export function downloadMarkdownFile(draft: BriefDraft): void {
  const md = formatBriefMarkdown(draft);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slugifyFilename(draft.title)}.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadPdfFile(draft: BriefDraft): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const checklist = getChecklist(draft.projectType);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  // Header bar
  doc.setFillColor(15, 76, 92);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 76, 92);
  doc.text('BRIEFREADY  ·  CLARITY BEFORE CODE. NO QUOTE, NO CLAIM.', margin, y);
  y += 22;

  doc.setFontSize(20);
  doc.setTextColor(17, 24, 39);
  const titleLines = doc.splitTextToSize(draft.title, maxWidth);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 24 + 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(82, 82, 91);
  doc.text(
    `Client: ${draft.clientName}   |   Type: ${checklist.shortName}   |   Score: ${draft.readiness.score}/100 (${draft.readiness.label})`,
    margin,
    y
  );
  y += 14;
  doc.text(
    `Mode: ${draft.mode === 'ai_verified' ? 'AI Verified + Evidence Lock' : 'Deterministic Rule-Only'}   |   Verified Quotes: ${draft.readiness.verifiedQuotesCount}`,
    margin,
    y
  );
  y += 18;

  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  // Fields section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(17, 24, 39);
  doc.text('Verified Brief Fields', margin, y);
  y += 16;

  for (const field of draft.fields) {
    ensureSpace(64);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    if (field.status === 'confirmed') doc.setTextColor(15, 118, 110);
    else if (field.status === 'vague') doc.setTextColor(180, 83, 9);
    else if (field.status === 'user_edited') doc.setTextColor(37, 99, 235);
    else doc.setTextColor(159, 18, 57);

    doc.text(`${field.label}  [${statusLabel(field.status)}]`, margin, y);
    y += 14;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27);
    const valLines = doc.splitTextToSize(field.value ?? 'To be confirmed', maxWidth - 10);
    doc.text(valLines, margin + 8, y);
    y += valLines.length * 13;

    if (field.evidence.length > 0) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(82, 82, 91);
      for (const ev of field.evidence.slice(0, 2)) {
        ensureSpace(22);
        const qLines = doc.splitTextToSize(
          `${ev.sourceId} [${ev.start}-${ev.end}]: "${ev.quote}"`,
          maxWidth - 14
        );
        doc.text(qLines, margin + 12, y);
        y += qLines.length * 11;
      }
    }
    y += 8;
  }

  // Questions section
  const questions = draft.questions.filter((q) => q.included).slice(0, 7);
  ensureSpace(60);
  doc.setDrawColor(228, 228, 231);
  doc.line(margin, y, pageWidth - margin, y);
  y += 20;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(17, 24, 39);
  doc.text(`Prioritised Client Questions (${questions.length}/7 max)`, margin, y);
  y += 18;

  questions.forEach((q, idx) => {
    ensureSpace(36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 76, 92);
    doc.text(`${idx + 1}. [${q.priority.toUpperCase()}]`, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 24, 27);
    const qLines = doc.splitTextToSize(q.question, maxWidth - 70);
    doc.text(qLines, margin + 68, y);
    y += qLines.length * 13 + 6;
  });

  doc.save(`${slugifyFilename(draft.title)}.pdf`);
}
