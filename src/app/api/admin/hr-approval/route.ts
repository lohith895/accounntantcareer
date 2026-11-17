// AccountantsCareer.com — Admin HR Recruiter Approval API
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || authUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Unauthorized. Admin privileges required." }, { status: 403 });
    }

    const body = await req.json();
    const { hrId, status } = body; // status: "APPROVED" | "REJECTED"

    if (!hrId || !status) {
      return NextResponse.json({ error: "hrId and status are required" }, { status: 400 });
    }

    const hr = await prisma.hRRecruiter.update({
      where: { id: hrId },
      data: {
        approvalStatus: status,
        approvedAt: status === "APPROVED" ? new Date() : null,
      },
    });

    // Also update User account status
    await prisma.user.update({
      where: { id: hr.userId },
      data: {
        status: status === "APPROVED" ? "ACTIVE" : "SUSPENDED",
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: authUser.userId,
        role: authUser.role,
        action: `HR_RECRUITER_${status}`,
        entityType: "HR_RECRUITER",
        entityId: hrId,
        newValueJson: JSON.stringify({ status }),
      },
    });

    return NextResponse.json({ success: true, hr });
  } catch (error) {
    console.error("HR approval error:", error);
    return NextResponse.json({ error: "Failed to update HR approval status" }, { status: 500 });
  }
}

