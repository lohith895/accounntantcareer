// AccountantsCareer.com — Admin Platform Metrics & Ledger API
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || authUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const [
      totalUsers,
      totalApplicants,
      totalEmployers,
      totalHRs,
      totalVacancies,
      totalApplications,
      totalPlacements,
      pendingHRs,
      commissions,
      systemConfigs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.applicant.count(),
      prisma.employer.count(),
      prisma.hRRecruiter.count(),
      prisma.vacancy.count(),
      prisma.application.count(),
      prisma.placementRecord.count(),
      prisma.hRRecruiter.findMany({
        where: { approvalStatus: "PENDING" },
        include: { user: { select: { email: true, createdAt: true } } },
      }),
      prisma.hRCommissionLedger.findMany({
        include: {
          hr: { select: { fullName: true, bankAccountNumber: true, bankIfsc: true } },
          placement: {
            include: {
              vacancy: { select: { jobTitle: true } },
              employer: { select: { organizationName: true } },
              applicant: { select: { fullName: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.systemConfig.findMany(),
    ]);

    // Financial ledger calculations
    const applicantRevenue = totalApplicants * 299;
    const totalCommissionLiability = commissions.reduce((sum, c) => sum + c.amount, 0);
    const paidCommissions = commissions
      .filter((c) => c.status === "PAID")
      .reduce((sum, c) => sum + c.amount, 0);

    return NextResponse.json({
      success: true,
      metrics: {
        totalUsers,
        totalApplicants,
        totalEmployers,
        totalHRs,
        totalVacancies,
        totalApplications,
        totalPlacements,
        financials: {
          applicantRevenue,
          totalCommissionLiability,
          paidCommissions,
          netDeficitSurplus: applicantRevenue - totalCommissionLiability,
        },
      },
      pendingHRs,
      commissions,
      systemConfigs,
    });
  } catch (error) {
    console.error("Admin overview error:", error);
    return NextResponse.json({ error: "Failed to fetch admin overview" }, { status: 500 });
  }
}

