// AccountantsCareer.com — Applicant ₹299 Entitlement Payment API
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || authUser.role !== "APPLICANT") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const applicant = await prisma.applicant.findUnique({
      where: { userId: authUser.userId },
    });

    if (!applicant) {
      return NextResponse.json({ error: "Applicant not found" }, { status: 404 });
    }

    if (applicant.isEntitled) {
      return NextResponse.json({
        success: true,
        message: "You already have active entitlement for unlimited job applications.",
        isEntitled: true,
      });
    }

    const orderId = `order_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const paymentId = `pay_${Date.now()}_simulated`;

    // Record transaction and activate entitlement
    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.paymentTransaction.create({
        data: {
          applicantId: applicant.id,
          orderId,
          paymentId,
          amount: 299.0,
          currency: "INR",
          gateway: "RAZORPAY_TEST",
          status: "SUCCESS",
          notes: "Applicant platform maintenance fee for unlimited applications",
        },
      });

      const updatedApplicant = await tx.applicant.update({
        where: { id: applicant.id },
        data: {
          isEntitled: true,
          entitlementPaidAt: new Date(),
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          userId: authUser.userId,
          role: authUser.role,
          action: "APPLICANT_FEE_PAID",
          entityType: "PAYMENT",
          entityId: transaction.id,
          newValueJson: JSON.stringify({ amount: 299, orderId, paymentId }),
        },
      });

      return { transaction, updatedApplicant };
    });

    return NextResponse.json({
      success: true,
      message: "Payment of ₹299 successful! Unlimited job applications unlocked.",
      transaction: result.transaction,
    });
  } catch (error) {
    console.error("Payment error:", error);
    return NextResponse.json({ error: "Payment processing failed" }, { status: 500 });
  }
}

