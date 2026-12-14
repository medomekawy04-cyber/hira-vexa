import type { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";

// Positive IDs are reserved for the original demo catalog. Live IDs are the
// negative of the unique DB sequence, so existing saved IDs never collide.
export const visibleJob: Prisma.EmployerJobWhereInput = {
  status: "PUBLISHED", publishedAt: { not: null },
  employer: { verificationStatus: "VERIFIED", user: { isActive: true, role: "EMPLOYER", emailVerified: true, phoneVerified: true } },
};
export const publicSelect = {
  publicId: true, title: true, category: true, governorate: true, city: true, workType: true,
  salaryMin: true, salaryMax: true, vacancies: true, description: true, requirements: true,
  workHours: true, daysOff: true, publishedAt: true, employer: { select: { businessName: true } },
} satisfies Prisma.EmployerJobSelect;
type Row = Prisma.EmployerJobGetPayload<{ select: typeof publicSelect }>;
export function toPublicJob(row: Row) {
  const { publicId, employer, city, workType, salaryMin, salaryMax, ...fields } = row;
  const salary = salaryMin === null ? "غير محدد" : salaryMax !== null && salaryMax !== salaryMin ? `${salaryMin} - ${salaryMax} جنيه` : `${salaryMin} جنيه`;
  return { ...fields, id: -publicId, company: employer.businessName, location: city, type: workType, salary };
}
export function liveJob(id: number, db: Pick<Prisma.TransactionClient,"employerJob"> = prisma) {
  return db.employerJob.findFirst({ where: { ...visibleJob, publicId: -id }, select: { id: true, title: true, employer: { select: { businessName: true } } } });
}
