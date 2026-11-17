// AccountantsCareer.com — User Authentication / Login API
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { comparePassword, signAuthToken, AUTH_COOKIE_NAME } from "@/lib/auth";
import { LoginSchema } from "@/lib/validations";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validatedData = LoginSchema.safeParse(body);

    if (!validatedData.success) {
      return NextResponse.json(
        { error: "Invalid credentials", details: validatedData.error.flatten() },
        { status: 400 }
      );
    }

    const { email, password } = validatedData.data;

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        applicant: { select: { id: true } },
        employer: { select: { id: true } },
        hrRecruiter: { select: { id: true, approvalStatus: true } },
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        { error: "Your account has been suspended by administration. Please contact support." },
        { status: 403 }
      );
    }

    let associatedId: string | undefined;
    if (user.role === "APPLICANT") associatedId = user.applicant?.id;
    if (user.role === "EMPLOYER") associatedId = user.employer?.id;
    if (user.role === "HR_RECRUITER") associatedId = user.hrRecruiter?.id;

    const token = await signAuthToken({
      userId: user.id,
      email: user.email,
      role: user.role as "APPLICANT" | "EMPLOYER" | "HR_RECRUITER" | "ADMIN",
      fullName: user.fullName,
      associatedId,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        status: user.status,
        associatedId,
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
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Internal server error during login" },
      { status: 500 }
    );
  }
}

