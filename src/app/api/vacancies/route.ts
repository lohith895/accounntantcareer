// AccountantsCareer.com — Vacancies API (List & Create)
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getRequestAuthUser } from "@/lib/auth";
import { VacancyCreateSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const state = searchParams.get("state");
    const district = searchParams.get("district");
    const software = searchParams.get("software");
    const query = searchParams.get("q");

    const authUser = await getRequestAuthUser(req);

    // Build filter conditions
    const where: any = {
      status: "PUBLISHED",
    };

    if (category) where.category = category;
    if (state) where.state = state;
    if (district) where.district = district;
    if (software) where.softwareRequirements = { contains: software };
    if (query) {
      where.OR = [
        { jobTitle: { contains: query } },
        { category: { contains: query } },
        { district: { contains: query } },
        { accountingSkills: { contains: query } },
      ];
    }

    const vacancies = await prisma.vacancy.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        employer: {
          select: {
            id: true,
            industry: true,
            district: true,
            state: true,
            cityArea: true,
            isVerified: true,
            // Confidential fields hidden from public view
            organizationName: authUser?.role === "ADMIN",
            officeAddress: authUser?.role === "ADMIN",
            contactPerson: authUser?.role === "ADMIN",
            contactPhone: authUser?.role === "ADMIN",
            contactEmail: authUser?.role === "ADMIN",
          },
        },
        allocation: {
          select: {
            id: true,
            hrId: true,
            status: true,
          },
        },
        _count: {
          select: {
            applications: true,
          },
        },
      },
    });

    return NextResponse.json({ success: true, vacancies });
  } catch (error) {
    console.error("Failed to fetch vacancies:", error);
    return NextResponse.json({ error: "Failed to fetch vacancies" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authUser = await getRequestAuthUser(req);
    if (!authUser || (authUser.role !== "EMPLOYER" && authUser.role !== "ADMIN")) {
      return NextResponse.json(
        { error: "Unauthorized. Only verified employers can publish vacancies." },
        { status: 403 }
      );
    }

    // Get employer ID
    let employerId = authUser.associatedId;
    if (!employerId && authUser.role === "ADMIN") {
      const firstEmployer = await prisma.employer.findFirst();
      employerId = firstEmployer?.id;
    }

    if (!employerId) {
      return NextResponse.json(
        { error: "Employer profile not found. Please complete organization registration." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const validatedData = VacancyCreateSchema.safeParse(body);

    if (!validatedData.success) {
      return NextResponse.json(
        { error: "Invalid vacancy details", details: validatedData.error.flatten() },
        { status: 400 }
      );
    }

    const data = validatedData.data;
    const publicRef = `AC-VAC-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const newVacancy = await prisma.vacancy.create({
      data: {
        publicRef,
        employerId,
        jobTitle: data.jobTitle,
        category: data.category,
        state: data.state,
        district: data.district,
        cityArea: data.cityArea,
        vacanciesCount: data.vacanciesCount,
        salaryMinLPA: data.salaryMinLPA,
        salaryMaxLPA: data.salaryMaxLPA,
        salaryPeriod: data.salaryPeriod,
        minExperienceYears: data.minExperienceYears,
        maxExperienceYears: data.maxExperienceYears,
        requiredQualification: data.requiredQualification,
        accountingSkills: JSON.stringify(data.accountingSkills),
        softwareRequirements: JSON.stringify(data.softwareRequirements),
        rawDescription: data.rawDescription,
        workingHours: data.workingHours,
        weeklyHolidays: data.weeklyHolidays,
        employmentType: data.employmentType,
        joiningRequirement: data.joiningRequirement,
        status: "PUBLISHED",
        isAnonymousPublic: true,
        publishedAt: new Date(),
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: authUser.userId,
        role: authUser.role,
        action: "VACANCY_POSTED",
        entityType: "VACANCY",
        entityId: newVacancy.id,
        newValueJson: JSON.stringify({ publicRef, title: data.jobTitle }),
      },
    });

    return NextResponse.json({ success: true, vacancy: newVacancy }, { status: 201 });
  } catch (error) {
    console.error("Vacancy creation error:", error);
    return NextResponse.json({ error: "Failed to create vacancy" }, { status: 500 });
  }
}

