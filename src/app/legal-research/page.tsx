import type { Metadata } from 'next';
import { LegalResearchPanel } from '@/components/legal-research-panel';
export const metadata: Metadata = { title: 'البحث في القانون المصري' };
export const dynamic = 'force-dynamic';
export default function LegalResearchPage() { return <LegalResearchPanel />; }
