import { notFound } from 'next/navigation';
import { Metadata } from 'next';
import { cookies } from 'next/headers';
import VacancyDetailsClient from './VacancyDetailsClient';
import { BackendVacancy } from '@/lib/vacancy-mapper';

export const dynamic = 'force-dynamic';

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';

async function fetchVacancy(id: string): Promise<BackendVacancy | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('ac_auth_token')?.value;
    const res = await fetch(`${BACKEND_URL}/api/v1/vacancies/${id}`, {
      cache: 'no-store',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return null;
    return (await res.json()) as BackendVacancy;
  } catch {
    return null;
  }
}

async function fetchSimilarVacancies(current: BackendVacancy): Promise<BackendVacancy[]> {
  try {
    const params = new URLSearchParams({
      limit: '4',
      category: current.category,
    });
    const res = await fetch(`${BACKEND_URL}/api/v1/vacancies?${params.toString()}`, {
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const payload = (await res.json()) as { data?: BackendVacancy[] };
    return (payload.data ?? []).filter((v) => v.id !== current.id).slice(0, 3);
  } catch {
    return [];
  }
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const vacancy = await fetchVacancy(id);

  if (!vacancy) {
    return {
      title: 'Vacancy Not Found | AccountantsCareer.com',
    };
  }

  return {
    title: `${vacancy.jobTitle} (${vacancy.district}) | AccountantsCareer.com`,
    description: `${vacancy.jobTitle} in ${vacancy.cityArea}, ${vacancy.district}. Required: ${vacancy.requiredQualification} • ₹${vacancy.salaryMinLPA} - ${vacancy.salaryMaxLPA} LPA`,
  };
}

export default async function JobDetailPage({ params }: PageProps) {
  const { id } = await params;
  const vacancy = await fetchVacancy(id);

  if (!vacancy) {
    notFound();
  }

  const similarVacancies = await fetchSimilarVacancies(vacancy);
  return <VacancyDetailsClient vacancy={vacancy} similarVacancies={similarVacancies} />;
}
