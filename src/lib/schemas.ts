import { z } from 'zod';

export const ProjectTypeSchema = z.enum([
  'website',
  'ecommerce',
  'web_app',
  'mobile_app',
  'api_integration',
  'branding',
]);

export const FieldStatusSchema = z.enum([
  'confirmed',
  'vague',
  'to_be_confirmed',
  'user_edited',
]);

export const PriorityLevelSchema = z.enum(['critical', 'high', 'medium']);

export const EvidenceCitationSchema = z.object({
  sourceId: z.string().min(1).max(40),
  quote: z.string().min(1).max(1000),
  start: z.number().int().min(0),
  end: z.number().int().min(1),
  verified: z.boolean(),
});

export const SourceSegmentSchema = z.object({
  id: z.string().min(1).max(40),
  label: z.string().min(1).max(120),
  text: z.string().min(1).max(20000),
  maskedText: z.string().max(20000),
  createdAt: z.string().min(1),
});

export const BriefFieldSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  description: z.string().max(400),
  status: FieldStatusSchema,
  value: z.string().max(1500).nullable(),
  evidence: z.array(EvidenceCitationSchema),
  vagueNotes: z.string().max(500).optional(),
  userNote: z.string().max(1000).optional(),
  priority: PriorityLevelSchema,
  weight: z.number().min(0).max(50),
  required: z.boolean(),
  rejectedAiClaim: z.string().max(1000).optional(),
  editedByUser: z.boolean().optional(),
  updatedAt: z.string(),
});

export const VagueFlagSchema = z.object({
  id: z.string().min(1),
  term: z.string().min(1).max(200),
  reason: z.string().min(1).max(400),
  clarificationPrompt: z.string().min(1).max(400),
  citation: EvidenceCitationSchema,
  relatedFieldId: z.string().optional(),
  resolved: z.boolean(),
  resolvedBySourceId: z.string().optional(),
});

export const ClientQuestionSchema = z.object({
  id: z.string().min(1),
  priority: PriorityLevelSchema,
  rank: z.number().int().min(1).max(7),
  question: z.string().min(1).max(500),
  whyItMatters: z.string().max(400),
  relatedFieldId: z.string().optional(),
  relatedFieldLabel: z.string().optional(),
  sourceTrigger: z.string().max(300).optional(),
  included: z.boolean(),
});

export const AnalyseRequestSchema = z.object({
  sourceText: z
    .string()
    .trim()
    .min(10, 'Please paste at least 10 characters of client text.')
    .max(15000, 'Client message must be under 15,000 characters.'),
  projectType: ProjectTypeSchema,
  maskingEnabled: z.boolean().default(true),
  preferAi: z.boolean().default(true),
  sourceId: z.string().min(1).max(40).default('SRC-0'),
});

export const ReplyRequestSchema = z.object({
  replyText: z
    .string()
    .trim()
    .min(4, 'Please paste a client reply before re-analysing.')
    .max(10000, 'Client reply must be under 10,000 characters.'),
  projectType: ProjectTypeSchema,
  maskingEnabled: z.boolean().default(true),
  preferAi: z.boolean().default(true),
  existingSources: z.array(SourceSegmentSchema).min(1).max(25),
  existingFields: z.array(BriefFieldSchema).min(1).max(40),
  existingVagueFlags: z.array(VagueFlagSchema).max(60),
});

/** Strict schema for untrusted AI structured output before Evidence Lock filtering */
export const AiClaimSchema = z.object({
  fieldId: z.string().min(1),
  value: z.string().min(1).max(600),
  quote: z.string().min(1).max(600),
  start: z.number().int().min(0).optional(),
  end: z.number().int().min(1).optional(),
  isVague: z.boolean().optional(),
  vagueNote: z.string().max(300).optional(),
});

export const AiExtractionSchema = z.object({
  detectedTitle: z.string().max(120).optional(),
  claims: z.array(AiClaimSchema).max(40),
  vagueTerms: z
    .array(
      z.object({
        term: z.string().min(1).max(120),
        quote: z.string().min(1).max(400),
        reason: z.string().min(1).max(300),
        clarificationPrompt: z.string().min(1).max(300),
        relatedFieldId: z.string().optional(),
      })
    )
    .max(20)
    .optional(),
});

export type AnalyseRequest = z.infer<typeof AnalyseRequestSchema>;
export type ReplyRequest = z.infer<typeof ReplyRequestSchema>;
export type AiExtraction = z.infer<typeof AiExtractionSchema>;
