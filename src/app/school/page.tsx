import { redirect } from 'next/navigation';
import { normalizeClassName } from '@/lib/classNormalizer';

interface SchoolPageProps {
  searchParams: Promise<{ class?: string; subject?: string }>;
}

export default async function SchoolPage({ searchParams }: SchoolPageProps) {
  const { class: rawClass, subject } = await searchParams;
  if (rawClass) {
    const normalized = normalizeClassName(rawClass);
    const qs = subject ? `?subject=${encodeURIComponent(subject)}` : '';
    redirect(`/class/${encodeURIComponent(normalized)}${qs}`);
  }
  if (subject) {
    redirect(`/library?q=${encodeURIComponent(subject)}`);
  }
  redirect('/#class-finder');
}
