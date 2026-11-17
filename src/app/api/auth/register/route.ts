// AccountantsCareer.com — User Registration API
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, signAuthToken, AUTH_COOKIE_NAME } from "@/lib/auth";
import { RegisterSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validatedData = RegisterSchema.safeParse(body);

    if (!validatedData.success) {
      return NextResponse.json(
        { error: "Invalid registration data", details: validatedData.error.flatten() },
        { status: 400 }
      );
    }

    const { fullName, email, phone, password, role } = validatedData.data;

    // Check existing email
    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Create User and specific role profile in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          email: email.toLowerCase(),
          phone,
          passwordHash,
          role,
          status: role === "HR_RECRUITER" ? "PENDING_VERIFICATION" : "ACTIVE",
        },
      });

      let associatedId = "";

      if (role === "APPLICANT") {
        const applicant = await tx.applicant.create({
          data: {
            userId: user.id,
            fullName,
            mobileNumber: phone,
            email: email.toLowerCase(),
            currentCity: "Visakhapatnam",
            currentState: "Andhra Pradesh",
            currentDistrict: "Visakhapatnam",
            preferredDistricts: JSON.stringify(["Visakhapatnam", "NTR (Vijayawada)", "Hyderabad"]),
            highestQualification: "B.Com (General)",
            preferredJobType: "FULL_TIME",
            expectedSalary: 3.5,
          },
        });
        associatedId = applicant.id;
      } else if (role === "EMPLOYER") {
        const employer = await tx.employer.create({
          data: {
            userId: user.id,
            organizationName: fullName + " Enterprises",
            tradeName: fullName,
            industry: "Manufacturing & Production",
            businessType: "Private Limited",
            state: "Andhra Pradesh",
            district: "Visakhapatnam",
            cityArea: "Autonagar",
            officeAddress: "Plot No. 12, Industrial Estate",
            contactPerson: fullName,
            contactPhone: phone,
            contactEmail: email.toLowerCase(),
          },
        });
        associatedId = employer.id;
      } else if (role === "HR_RECRUITER") {
        const hr = await tx.hRRecruiter.create({
          data: {
            userId: user.id,
            fullName,
            mobileNumber: phone,
            email: email.toLowerCase(),
            currentEmploymentStatus: "FREELANCE",
            workingHoursAvailability: "FULL_TIME",
            languagesSpoken: "Telugu, English",
            approvalStatus: "PENDING",
          },
        });
        associatedId = hr.id;
      }

      // Log registration in Audit Log
      await tx.auditLog.create({
        data: {
          userId: user.id,
          role: user.role,
          action: "USER_REGISTERED",
          entityType: "USER",
          entityId: user.id,
          newValueJson: JSON.stringify({ email: user.email, role: user.role }),
        },
      });

      return { user, associatedId };
    });

    const token = await signAuthToken({
      userId: result.user.id,
      email: result.user.email,
      role: result.user.role as "APPLICANT" | "EMPLOYER" | "HR_RECRUITER" | "ADMIN",
      fullName: result.user.fullName,
      associatedId: result.associatedId,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: result.user.id,
        email: result.user.email,
        fullName: result.user.fullName,
        role: result.user.role,
        status: result.user.status,
        associatedId: result.associatedId,
      },
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Internal server error during registration" },
      { status: 500 }
    );
  }
}
