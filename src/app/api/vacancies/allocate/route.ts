// AccountantsCareer.com — HR Vacancy Allocation Engine API
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";
import { canHRAcceptVacancy } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || (authUser.role !== "HR_RECRUITER" && authUser.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Unauthorized. Only Freelance HR Recruiters can claim vacancies." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { vacancyId } = body;

    if (!vacancyId) {
      return NextResponse.json({ error: "Vacancy ID is required" }, { status: 400 });
    }

    // Look up HR Recruiter profile
    const hr = await prisma.hRRecruiter.findUnique({
      where: { userId: authUser.userId },
    });

    if (!hr && authUser.role !== "ADMIN") {
      return NextResponse.json(
        { error: "HR Recruiter profile not found." },
        { status: 400 }
      );
    }

    if (hr) {
      // Enforce the 3 core business eligibility rules
      const eligibility = canHRAcceptVacancy(
        hr.approvalStatus,
        hr.lastVacancyAcceptedAt,
        hr.activeVacanciesCount,
        5 // Configurable limit
      );

      if (!eligibility.allowed) {
        return NextResponse.json({ error: eligibility.reason }, { status: 400 });
      }
    }

    // Atomic Allocation Transaction
    const allocationResult = await prisma.$transaction(async (tx) => {
      // 1. Check if vacancy exists and is available
      const vacancy = await tx.vacancy.findUnique({
        where: { id: vacancyId },
        include: { allocation: true },
      });

      if (!vacancy) {
        throw new Error("Vacancy not found");
      }

      if (vacancy.allocation && vacancy.allocation.status === "ACTIVE") {
        throw new Error("This vacancy has already been accepted by another HR recruiter.");
      }

      const hrId = hr ? hr.id : (await tx.hRRecruiter.findFirst())?.id!;

      // 2. Create or update allocation
      const allocation = await tx.vacancyAllocation.upsert({
        where: { vacancyId },
        create: {
          vacancyId,
          hrId,
          status: "ACTIVE",
          allocationType: "FIRST_ACCEPT",
          acceptedAt: new Date(),
          lastActivityAt: new Date(),
        },
        update: {
          hrId,
          status: "ACTIVE",
          allocationType: "FIRST_ACCEPT",
          acceptedAt: new Date(),
          lastActivityAt: new Date(),
          warningCount: 0,
        },
      });

      // 3. Update HR Recruiter's active workload and 24h rolling cooldown timer
      if (hr) {
        await tx.hRRecruiter.update({
          where: { id: hr.id },
          data: {
            activeVacanciesCount: { increment: 1 },
            lastVacancyAcceptedAt: new Date(),
          },
        });
      }

      // 4. Update Vacancy status to ASSIGNED
      await tx.vacancy.update({
        where: { id: vacancyId },
        data: { status: "ASSIGNED" },
      });

      // 5. Create Audit Log
      await tx.auditLog.create({
        data: {
          userId: authUser.userId,
          role: authUser.role,
          action: "VACANCY_ALLOCATED",
          entityType: "VACANCY_ALLOCATION",
          entityId: allocation.id,
          newValueJson: JSON.stringify({ vacancyId, hrId, type: "FIRST_ACCEPT" }),
        },
      });

      return allocation;
    });

    return NextResponse.json({
      success: true,
      message: "Vacancy successfully assigned! Employer contact details are now unlocked.",
      allocation: allocationResult,
    });
  } catch (error: any) {
    console.error("Vacancy allocation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to accept vacancy" },
      { status: 400 }
    );
  }
}

