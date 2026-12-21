export type ProjectType =
  | 'website'
  | 'ecommerce'
  | 'web_app'
  | 'mobile_app'
  | 'api_integration'
  | 'branding';

export type FieldStatus =
  | 'confirmed'
  | 'vague'
  | 'to_be_confirmed'
  | 'user_edited';

export type PriorityLevel = 'critical' | 'high' | 'medium';

export type AnalysisMode = 'ai_verified' | 'rule_only';

export type WorkflowStep = 1 | 2 | 3 | 4 | 5 | 6;

export interface SourceSegment {
  id: string; // e.g. "SRC-0", "REPLY-1", "REPLY-2"
  label: string; // e.g. "Initial Client Message", "Client Reply #1"
  text: string;
  maskedText: string;
  createdAt: string;
}

export interface EvidenceCitation {
  sourceId: string;
  quote: string;
  start: number; // inclusive UTF-16 character index in SourceSegment.text
  end: number; // exclusive UTF-16 character index in SourceSegment.text
  verified: boolean; // true iff source.text.slice(start, end) === quote
}

export interface BriefField {
  id: string; // matches checklist item id or custom field id
  label: string;
  category: string;
  description: string;
  status: FieldStatus;
  value: string | null; // null when to_be_confirmed
  evidence: EvidenceCitation[];
  vagueNotes?: string;
  userNote?: string;
  priority: PriorityLevel;
  weight: number;
  required: boolean;
  rejectedAiClaim?: string; // populated if AI proposed a claim that failed Evidence Lock
  editedByUser?: boolean;
  updatedAt: string;
}

export interface VagueFlag {
  id: string;
  term: string;
  reason: string;
  clarificationPrompt: string;
  citation: EvidenceCitation;
  relatedFieldId?: string;
  resolved: boolean;
  resolvedBySourceId?: string;
}

export interface InjectionAlert {
  id: string;
  severity: 'high' | 'medium';
  patternLabel: string;
  matchedText: string;
  start: number;
  end: number;
  sourceId: string;
}

export interface MaskingMatch {
  placeholder: string; // e.g. [EMAIL_1]
  type: 'email' | 'phone' | 'api_key' | 'url_token' | 'card' | 'ssn';
  original: string;
  start: number;
  end: number;
}

export interface ReadinessBreakdown {
  score: number; // 0-100
  label: 'Not Ready' | 'Early Draft' | 'Needs Clarification' | 'Mostly Ready' | 'Ready to Quote';
  confirmedCount: number;
  userEditedCount: number;
  vagueCount: number;
  missingCount: number;
  totalItems: number;
  earnedWeight: number;
  totalWeight: number;
  verifiedQuotesCount: number;
  rejectedClaimsCount: number;
}

export interface ClientQuestion {
  id: string;
  priority: PriorityLevel;
  rank: number; // 1..7
  question: string;
  whyItMatters: string;
  relatedFieldId?: string;
  relatedFieldLabel?: string;
  sourceTrigger?: string; // quote or "Missing requirement"
  included: boolean;
}

export type ChangeType =
  | 'confirmed'
  | 'updated'
  | 'vague_resolved'
  | 'vague_added'
  | 'field_edited'
  | 'question_updated'
  | 'evidence_added';

export interface ChangeLogEntry {
  id: string;
  timestamp: string;
  sourceId?: string;
  sourceLabel: string;
  type: ChangeType;
  fieldId?: string;
  fieldLabel: string;
  previousValue: string | null;
  newValue: string | null;
  previousStatus?: FieldStatus;
  newStatus?: FieldStatus;
  summary: string;
  evidence?: EvidenceCitation;
}

export interface BriefSnapshot {
  id: string;
  label: string;
  createdAt: string;
  sources: SourceSegment[];
  fields: BriefField[];
  vagueFlags: VagueFlag[];
  questions: ClientQuestion[];
  readiness: ReadinessBreakdown;
  injectionAlerts: InjectionAlert[];
  mode: AnalysisMode;
  fallbackReason?: string;
}

export interface BriefDraft {
  id: string;
  title: string;
  clientName: string;
  projectType: ProjectType;
  createdAt: string;
  updatedAt: string;
  currentStep: WorkflowStep;
  sources: SourceSegment[];
  fields: BriefField[];
  vagueFlags: VagueFlag[];
  questions: ClientQuestion[];
  readiness: ReadinessBreakdown;
  injectionAlerts: InjectionAlert[];
  maskingEnabled: boolean;
  maskedCount: number;
  mode: AnalysisMode;
  fallbackReason?: string;
  changeLog: ChangeLogEntry[];
  history: BriefSnapshot[]; // stack for Undo
  customNotes: string;
  briefStatus: 'draft' | 'verified' | 'sent_questions' | 'ready_to_quote';
}

export interface ChecklistItemDefinition {
  id: string;
  label: string;
  category: string;
  description: string;
  priority: PriorityLevel;
  weight: number;
  required: boolean;
  questionTemplate: string;
  whyItMatters: string;
  // Rule-only extraction hints
  extractPatterns?: Array<{
    regex: RegExp;
    formatValue: (match: RegExpMatchArray) => string;
    isVague?: boolean;
    vagueNote?: string;
  }>;
}

export interface ProjectChecklistDefinition {
  type: ProjectType;
  name: string;
  shortName: string;
  description: string;
  items: ChecklistItemDefinition[];
}

export interface AnalysisResponsePayload {
  projectType: ProjectType;
  mode: AnalysisMode;
  fallbackReason?: string;
  aiProvider?: string;
  fields: BriefField[];
  vagueFlags: VagueFlag[];
  questions: ClientQuestion[];
  readiness: ReadinessBreakdown;
  injectionAlerts: InjectionAlert[];
  maskedCount: number;
  maskedTextPreview: string;
  maskingSummary: Array<{ type: MaskingMatch['type']; count: number }>;
  rejectedClaims: Array<{ fieldId: string; claimedValue: string; badQuote: string; reason: string }>;
  detectedTitle?: string;
  detectedClientHint?: string;
}

export interface ReplyResponsePayload {
  replySource: SourceSegment;
  mode: AnalysisMode;
  fallbackReason?: string;
  fields: BriefField[];
  vagueFlags: VagueFlag[];
  questions: ClientQuestion[];
  readiness: ReadinessBreakdown;
  injectionAlerts: InjectionAlert[];
  changeEntries: ChangeLogEntry[];
  maskedCount: number;
  rejectedClaims: Array<{ fieldId: string; claimedValue: string; badQuote: string; reason: string }>;
}
