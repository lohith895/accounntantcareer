// AccountantsCareer.com — Applications API (Submit & List)
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const vacancyId = searchParams.get("vacancyId");

    let where: any = {};

    if (authUser.role === "APPLICANT") {
      const applicant = await prisma.applicant.findUnique({
        where: { userId: authUser.userId },
      });
      if (!applicant) return NextResponse.json({ applications: [] });
      where.applicantId = applicant.id;
    } else if (authUser.role === "EMPLOYER") {
      const employer = await prisma.employer.findUnique({
        where: { userId: authUser.userId },
      });
      if (!employer) return NextResponse.json({ applications: [] });
      where.vacancy = { employerId: employer.id };
    } else if (authUser.role === "HR_RECRUITER") {
      const hr = await prisma.hRRecruiter.findUnique({
        where: { userId: authUser.userId },
      });
      if (!hr) return NextResponse.json({ applications: [] });
      where.vacancy = { allocation: { hrId: hr.id } };
    }

    if (vacancyId) {
      where.vacancyId = vacancyId;
    }

    const applications = await prisma.application.findMany({
      where,
      orderBy: { appliedAt: "desc" },
      include: {
        vacancy: {
          select: {
            id: true,
            publicRef: true,
            jobTitle: true,
            category: true,
            district: true,
            state: true,
            salaryMinLPA: true,
            salaryMaxLPA: true,
            employer: {
              select: {
                organizationName: true,
                tradeName: true,
                industry: true,
                isVerified: true,
              },
            },
          },
        },
        applicant: {
          select: {
            id: true,
            fullName: true,
            mobileNumber: true,
            email: true,
            highestQualification: true,
            totalExperienceYears: true,
            tallyPrimeLevel: true,
            gstKnowledgeLevel: true,
            tdsKnowledgeLevel: true,
            excelLevel: true,
            skillPassport: true,
          },
        },
        statusLogs: {
          orderBy: { timestamp: "desc" },
          take: 5,
        },
        interviews: {
          orderBy: { scheduledAt: "desc" },
          take: 1,
        },
        placement: true,
      },
    });

    return NextResponse.json({ success: true, applications });
  } catch (error) {
    console.error("Fetch applications error:", error);
    return NextResponse.json({ error: "Failed to fetch applications" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || authUser.role !== "APPLICANT") {
      return NextResponse.json(
        { error: "Unauthorized. Only registered accountants can apply for vacancies." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { vacancyId } = body;

    if (!vacancyId) {
      return NextResponse.json({ error: "Vacancy ID is required" }, { status: 400 });
    }

    const applicant = await prisma.applicant.findUnique({
      where: { userId: authUser.userId },
    });

    if (!applicant) {
      return NextResponse.json({ error: "Applicant profile not found" }, { status: 404 });
    }

    // Enforce ₹299 Platform Fee Entitlement
    if (!applicant.isEntitled) {
      return NextResponse.json(
        {
          error: "ENTITLEMENT_REQUIRED",
          message: "A one-time platform maintenance fee of ₹299 is required before submitting applications. Once paid, you receive unlimited job applications.",
          feeAmount: 299,
        },
        { status: 402 } // Payment Required
      );
    }

    // Check duplicate application
    const existing = await prisma.application.findFirst({
      where: {
        vacancyId,
        applicantId: applicant.id,
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "You have already applied for this vacancy." },
        { status: 409 }
      );
    }

    const applicationNumber = `APP-2026-${Math.floor(10000 + Math.random() * 90000)}`;

    const application = await prisma.$transaction(async (tx) => {
      const app = await tx.application.create({
        data: {
          applicationNumber,
          vacancyId,
          applicantId: applicant.id,
          currentStatus: "APPLIED",
        },
      });

      await tx.applicationStatusLog.create({
        data: {
          applicationId: app.id,
          fromStatus: "NEW",
          toStatus: "APPLIED",
          changedByUserId: authUser.userId,
          reason: "Candidate applied via platform.",
        },
      });

      // Update HR vacancy allocation activity timestamp if assigned
      const allocation = await tx.vacancyAllocation.findUnique({
        where: { vacancyId },
      });
      if (allocation) {
        await tx.vacancyAllocation.update({
          where: { vacancyId },
          data: { lastActivityAt: new Date() },
        });
      }

      return app;
    });

    return NextResponse.json(
      {
        success: true,
        message: "Application submitted successfully!",
        application,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Application submission error:", error);
    return NextResponse.json({ error: "Failed to submit application" }, { status: 500 });
  }
}
