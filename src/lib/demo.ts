import { ProjectType } from './types';

export const BAKERY_DEMO_TEXT =
  "Hi! We need a modern website for our bakery ASAP. It should have a menu page and online ordering. We'll send photos next week. Keep it simple so our staff can update prices.";

export const BAKERY_SAMPLE_REPLY =
  "Good questions! Budget is $6,000-$8,000 and we'd love to launch by March 15, 2027. We only need local pickup (no delivery yet) and we already use Square for payments. We have about 35 menu items, our own logo, and we already own sunnysidebakery.com on GoDaddy.";

export interface DemoPreset {
  id: string;
  label: string;
  title: string;
  clientName: string;
  projectType: ProjectType;
  text: string;
  sampleReply: string;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'bakery-demo',
    label: 'Bakery Website (Official Demo)',
    title: 'Bakery Website & Online Ordering',
    clientName: 'Bakery Client',
    projectType: 'website',
    text: BAKERY_DEMO_TEXT,
    sampleReply: BAKERY_SAMPLE_REPLY,
  },
  {
    id: 'saas-demo',
    label: 'SaaS MVP App',
    title: 'Internal Scheduling Web App',
    clientName: 'Ops Team Lead',
    projectType: 'web_app',
    text: 'Looking to build a clean web app for our 40 field technicians to log job hours and upload receipts. Needs login and an admin dashboard. Budget is around $25k. Reach out to ops@example-fieldco.test or 555-019-4821 soon.',
    sampleReply:
      'We need SSO with Google Workspace, CSV export for payroll, and launch in Q2 2027. Mobile browsers only — no native app needed.',
  },
  {
    id: 'ecommerce-demo',
    label: 'Boutique E-commerce',
    title: 'Ceramics Online Store',
    clientName: 'Studio Owner',
    projectType: 'ecommerce',
    text: 'We want an affordable online store to sell handmade mugs and bowls. We have about 60 SKUs and ship within the US using Stripe. Need it launched fast before the holiday rush.',
    sampleReply:
      'Target launch is November 1, 2027. Budget is $12,000. We want Shopify with flat-rate $9 shipping and free shipping over $75.',
  },
];
