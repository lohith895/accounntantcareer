import { notFound } from 'next/navigation';
import { getJobById, getJobs } from '@/lib/db';
import JobDetailsClient from './JobDetailsClient';
import { Metadata } from 'next';

export async function generateStaticParams() {
  const jobs = await getJobs();
  return jobs.map((job) => ({
    id: job.id,
  }));
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const job = await getJobById(id);

  if (!job) {
    return {
      title: 'Job Not Found | AccountantsCareer.com',
    };
  }

  return {
    title: `${job.title} at ${job.company} | AccountantsCareer.com`,
    description: `${job.title} vacancy in ${job.city}. Required: ${job.qualifications.join(', ')} • ${job.salaryLabel}`,
  };
}

export default async function JobDetailPage({ params }: PageProps) {
  const { id } = await params;
  const job = await getJobById(id);

  if (!job) {
    notFound();
  }

  const allJobs = await getJobs();
  const similarJobs = allJobs
    .filter((j) => j.id !== job.id && (j.category === job.category || j.city === job.city))
    .slice(0, 3);

  return <JobDetailsClient job={job} similarJobs={similarJobs} />;
}
