// AccountantsCareer.com — Application Status Transition & Placement Engine
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || (authUser.role !== "HR_RECRUITER" && authUser.role !== "EMPLOYER" && authUser.role !== "ADMIN")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await req.json();
    const { applicationId, toStatus, reason, offeredCtcLPA, offeredSalaryMonthly, dateOfJoining } = body;

    if (!applicationId || !toStatus) {
      return NextResponse.json(
        { error: "applicationId and toStatus are required" },
        { status: 400 }
      );
    }

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        vacancy: {
          include: {
            allocation: true,
          },
        },
        applicant: true,
        placement: true,
      },
    });

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    const fromStatus = application.currentStatus;

    // Process transition in transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update application status
      const updatedApp = await tx.application.update({
        where: { id: applicationId },
        data: { currentStatus: toStatus },
      });

      // 2. Log status transition
      await tx.applicationStatusLog.create({
        data: {
          applicationId,
          fromStatus,
          toStatus,
          changedByUserId: authUser.userId,
          reason: reason || `Status updated from ${fromStatus} to ${toStatus}`,
        },
      });

      // 3. Touch HR lastActivityAt to prevent 5-day SLA timeout
      if (application.vacancy.allocation) {
        await tx.vacancyAllocation.update({
          where: { vacancyId: application.vacancyId },
          data: { lastActivityAt: new Date() },
        });
      }

      // 4. Handle "SELECTED" transition (creates PlacementRecord)
      if (toStatus === "SELECTED" && (offeredSalaryMonthly || offeredCtcLPA) && dateOfJoining) {
        const doj = new Date(dateOfJoining);
        const coolingEnd = new Date(doj.getTime() + 7 * 24 * 60 * 60 * 1000); // DOJ + 7 days
        const monthly = offeredSalaryMonthly
          ? parseFloat(offeredSalaryMonthly)
          : (offeredCtcLPA ? (parseFloat(offeredCtcLPA) * 100000 / 12) : 35000);
        const ctc = offeredCtcLPA
          ? parseFloat(offeredCtcLPA)
          : parseFloat(((monthly * 12) / 100000).toFixed(2));

        const placement = await tx.placementRecord.upsert({
          where: { applicationId },
          create: {
            applicationId,
            vacancyId: application.vacancyId,
            applicantId: application.applicantId,
            employerId: application.vacancy.employerId,
            hrId: application.vacancy.allocation?.hrId,
            offeredSalaryMonthly: monthly,
            offeredCtcLPA: ctc,
            dateOfJoining: doj,
            coolingWindowEndDate: coolingEnd,
            status: "JOINING_PENDING",
            verificationNotes: reason,
          },
          update: {
            offeredSalaryMonthly: monthly,
            offeredCtcLPA: ctc,
            dateOfJoining: doj,
            coolingWindowEndDate: coolingEnd,
          },
        });

        // Create pending commission entry for the assigned HR
        if (application.vacancy.allocation?.hrId) {
          await tx.hRCommissionLedger.upsert({
            where: { placementId: placement.id },
            create: {
              hrId: application.vacancy.allocation.hrId,
              placementId: placement.id,
              amount: 500.0,
              fundingSource: "PLATFORM_SUBSIDY",
              status: "PENDING_COOLING",
              eligibleAt: coolingEnd,
            },
            update: {
              eligibleAt: coolingEnd,
            },
          });
        }
      }

      // 5. Handle "JOINED" confirmation
      if (toStatus === "JOINED") {
        if (application.placement) {
          await tx.placementRecord.update({
            where: { applicationId },
            data: {
              candidateJoiningConfirmed: true,
              candidateConfirmedAt: new Date(),
              employerJoiningConfirmed: true,
              employerConfirmedAt: new Date(),
              status: "IN_COOLING_PERIOD",
            },
          });

          // Mark candidate as placed & set date of joining for entitlement countdown
          await tx.applicant.update({
            where: { id: application.applicantId },
            data: {
              isPlaced: true,
              dateOfJoining: application.placement.dateOfJoining,
            },
          });
        }
      }

      return updatedApp;
    });

    return NextResponse.json({
      success: true,
      message: `Status transitioned to ${toStatus}`,
      application: result,
    });
  } catch (error: any) {
    console.error("Status transition error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update application status" },
      { status: 500 }
    );
  }
}

