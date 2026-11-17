import fs from 'fs/promises';
import path from 'path';
import { Job, JobApplication } from '../types/job';
import { SEED_JOBS } from '../data/seed-jobs';

const DATA_DIR = path.join(process.cwd(), 'data');
const JOBS_FILE = path.join(DATA_DIR, 'jobs.json');
const APPLICATIONS_FILE = path.join(DATA_DIR, 'applications.json');

// Ensure data folder and files exist
async function ensureDataFiles(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    
    try {
      await fs.access(JOBS_FILE);
    } catch {
      await fs.writeFile(JOBS_FILE, JSON.stringify(SEED_JOBS, null, 2), 'utf-8');
    }

    try {
      await fs.access(APPLICATIONS_FILE);
    } catch {
      await fs.writeFile(APPLICATIONS_FILE, JSON.stringify([], null, 2), 'utf-8');
    }
  } catch (err) {
    console.error('Error ensuring data files:', err);
  }
}

export async function getJobs(): Promise<Job[]> {
  await ensureDataFiles();
  try {
    const data = await fs.readFile(JOBS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Failed to read jobs:', err);
    return SEED_JOBS;
  }
}

export async function getJobById(id: string): Promise<Job | null> {
  const jobs = await getJobs();
  return jobs.find((job) => job.id === id) || null;
}

export async function createJob(newJobData: Omit<Job, 'id' | 'postedAt'>): Promise<Job> {
  await ensureDataFiles();
  const jobs = await getJobs();
  
  const newJob: Job = {
    ...newJobData,
    id: `lekha-job-${Date.now()}`,
    postedAt: new Date().toISOString(),
  };

  jobs.unshift(newJob);
  await fs.writeFile(JOBS_FILE, JSON.stringify(jobs, null, 2), 'utf-8');
  return newJob;
}

export async function getApplications(): Promise<JobApplication[]> {
  await ensureDataFiles();
  try {
    const data = await fs.readFile(APPLICATIONS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Failed to read applications:', err);
    return [];
  }
}

export async function createApplication(
  appData: Omit<JobApplication, 'id' | 'appliedAt' | 'status'>
): Promise<JobApplication> {
  await ensureDataFiles();
  const applications = await getApplications();

  const newApp: JobApplication = {
    ...appData,
    id: `app-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    appliedAt: new Date().toISOString(),
    status: 'Pending',
  };

  applications.unshift(newApp);
  await fs.writeFile(APPLICATIONS_FILE, JSON.stringify(applications, null, 2), 'utf-8');
  return newApp;
}

export async function updateApplicationStatus(
  id: string,
  status: JobApplication['status']
): Promise<JobApplication | null> {
  await ensureDataFiles();
  const applications = await getApplications();
  const index = applications.findIndex((a) => a.id === id);
  if (index === -1) return null;

  applications[index].status = status;
  await fs.writeFile(APPLICATIONS_FILE, JSON.stringify(applications, null, 2), 'utf-8');
  return applications[index];
}

