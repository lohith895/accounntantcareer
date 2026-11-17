// AccountantsCareer.com — Current Session / Me API
import { NextRequest, NextResponse } from "next/server";
import { getRequestAuthUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser) {
      return NextResponse.json({ user: null }, { status: 200 });
    }

    const user = await prisma.user.findUnique({
      where: { id: authUser.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        phone: true,
        applicant: {
          select: {
            id: true,
            isEntitled: true,
            currentCity: true,
            currentState: true,
            totalExperienceYears: true,
          },
        },
        employer: {
          select: {
            id: true,
            organizationName: true,
            isVerified: true,
          },
        },
        hrRecruiter: {
          select: {
            id: true,
            approvalStatus: true,
            activeVacanciesCount: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ user: null }, { status: 200 });
    }

    return NextResponse.json({ user });
  } catch (error) {
    console.error("Session check error:", error);
    return NextResponse.json({ error: "Failed to retrieve session" }, { status: 500 });
  }
}

