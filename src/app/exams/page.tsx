import { redirect } from 'next/navigation';

interface ExamsPageProps {
  searchParams: Promise<{ exam?: string }>;
}

const EXAM_HUB_ROUTES: Record<string, string> = {
  'jee': '/class/JEE',
  'jee-main': '/class/JEE',
  'jee-advanced': '/class/JEE',
  'neet': '/class/NEET',
  'neet-ug': '/class/NEET',
  'cuet': '/class/CUET',
};

export default async function ExamsPage({ searchParams }: ExamsPageProps) {
  const { exam } = await searchParams;
  const target = exam ? EXAM_HUB_ROUTES[exam.toLowerCase()] : undefined;
  if (target) {
    redirect(target);
  }
  redirect('/#class-finder');
}
