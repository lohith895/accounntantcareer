'use client';

import React from 'react';
import JobDetailsClient from './JobDetailsClient';
import { BackendVacancy, mapVacancyToJob } from '@/lib/vacancy-mapper';

interface Props {
  vacancy: BackendVacancy;
  similarVacancies: BackendVacancy[];
}

export default function VacancyDetailsClient({ vacancy, similarVacancies }: Props) {
  const job = mapVacancyToJob(vacancy);
  const similarJobs = similarVacancies.map(mapVacancyToJob);

  return <JobDetailsClient job={job} similarJobs={similarJobs} />;
}
