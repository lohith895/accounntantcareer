// AccountantsCareer.com — Single Vacancy Details API (with Role-Based Anonymization)
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";
import { canViewConfidentialEmployerDetails } from "@/lib/rbac";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const authUser = await getRequestAuthUser(req);

    const vacancy = await prisma.vacancy.findUnique({
      where: { id },
      include: {
        employer: true,
        allocation: {
          include: {
            hr: {
              select: {
                id: true,
                fullName: true,
                rating: true,
                totalPlacements: true,
              },
            },
          },
        },
        _count: {
          select: { applications: true },
        },
      },
    });

    if (!vacancy) {
      return NextResponse.json({ error: "Vacancy not found" }, { status: 404 });
    }

    // Determine if requester is authorized to view confidential employer details
    const isAuthorized = canViewConfidentialEmployerDetails(
      authUser,
      vacancy.employerId,
      vacancy.allocation?.hrId
    );

    // If not authorized, sanitize employer confidential PII
    const sanitizedEmployer = isAuthorized
      ? vacancy.employer
      : {
          id: vacancy.employer.id,
          organizationName: vacancy.employer.tradeName || "Confidential Organization",
          tradeName: vacancy.employer.tradeName || "Confidential",
          industry: vacancy.employer.industry,
          businessType: vacancy.employer.businessType,
          state: vacancy.employer.state,
          district: vacancy.employer.district,
          cityArea: vacancy.employer.cityArea,
          officeAddress: "[Protected - Revealed to assigned HR & shortlisted candidates]",
          contactPerson: "[Protected]",
          contactPhone: "[Protected]",
          contactEmail: "[Protected]",
          isVerified: vacancy.employer.isVerified,
        };

    return NextResponse.json({
      success: true,
      vacancy: {
        ...vacancy,
        employer: sanitizedEmployer,
        isConfidentialShieldActive: !isAuthorized,
      },
    });
  } catch (error) {
    console.error("Error fetching vacancy:", error);
    return NextResponse.json({ error: "Failed to fetch vacancy details" }, { status: 500 });
  }
}

