import { NextRequest, NextResponse } from 'next/server';
import { getJobs, createJob } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('q')?.toLowerCase() || '';
    const qualification = searchParams.get('qualification');
    const software = searchParams.get('software');
    const category = searchParams.get('category');
    const city = searchParams.get('city');
    const workMode = searchParams.get('workMode');
    const minSalary = searchParams.get('minSalary');
    const jobType = searchParams.get('jobType');

    let jobs = await getJobs();

    if (search) {
      jobs = jobs.filter(
        (job) =>
          job.title.toLowerCase().includes(search) ||
          job.company.toLowerCase().includes(search) ||
          job.city.toLowerCase().includes(search) ||
          job.description.toLowerCase().includes(search) ||
          job.software.some((s) => s.toLowerCase().includes(search)) ||
          job.qualifications.some((q) => q.toLowerCase().includes(search))
      );
    }

    if (qualification) {
      jobs = jobs.filter((job) =>
        job.qualifications.some((q) => q.toLowerCase() === qualification.toLowerCase())
      );
    }

    if (software) {
      jobs = jobs.filter((job) =>
        job.software.some((s) => s.toLowerCase() === software.toLowerCase())
      );
    }

    if (category) {
      jobs = jobs.filter((job) => job.category.toLowerCase() === category.toLowerCase());
    }

    if (city) {
      jobs = jobs.filter((job) => job.city.toLowerCase() === city.toLowerCase());
    }

    if (workMode) {
      jobs = jobs.filter((job) => job.workMode.toLowerCase() === workMode.toLowerCase());
    }

    if (jobType) {
      jobs = jobs.filter((job) => job.jobType.toLowerCase() === jobType.toLowerCase());
    }

    if (minSalary) {
      const minSalaryNum = parseFloat(minSalary);
      if (!isNaN(minSalaryNum)) {
        jobs = jobs.filter((job) => job.salaryMaxLPA >= minSalaryNum);
      }
    }

    return NextResponse.json({ success: true, count: jobs.length, data: jobs });
  } catch (error) {
    console.error('Error fetching jobs:', error);
    return NextResponse.json(
      { success: false, error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validation
    if (!body.title || !body.company || !body.city || !body.salaryLabel) {
      return NextResponse.json(
        { success: false, error: 'Missing required job fields' },
        { status: 400 }
      );
    }

    const newJob = await createJob({
      title: body.title,
      company: body.company,
      companyType: body.companyType || body.firmType || 'Manufacturing SME',
      location: body.location || `${body.city}, India`,
      city: body.city,
      workMode: body.workMode || 'On-site',
      jobType: body.jobType || 'Full-Time',
      category: body.category || 'Senior Accountant',
      qualifications: body.qualifications || ['B.Com (Bachelor of Commerce)'],
      software: body.software || ['Tally Prime'],
      experienceMin: Number(body.experienceMin) || 0,
      experienceMax: Number(body.experienceMax) || 3,
      salaryMinLPA: Number(body.salaryMinLPA) || 3,
      salaryMaxLPA: Number(body.salaryMaxLPA) || 6,
      salaryLabel: body.salaryLabel,
      isFresherFriendly: body.isFresherFriendly || false,
      featured: body.featured || false,
      urgentHiring: body.urgentHiring || false,
      description: body.description || '',
      responsibilities: body.responsibilities || [],
      requirements: body.requirements || [],
      benefits: body.benefits || [],
      contactEmail: body.contactEmail || 'hr@company.com',
      deadline: body.deadline,
    });

    return NextResponse.json({ success: true, data: newJob }, { status: 201 });
  } catch (error) {
    console.error('Error creating job:', error);
    return NextResponse.json(
      { success: false, error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

