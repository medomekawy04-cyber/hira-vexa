import { createHash } from "node:crypto";
import type { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "vexa_session";
export const accessSelect = {
  id: true,
  role: true,
  isActive: true,
  emailVerified: true,
  phoneVerified: true,
  employerProfile: { select: { verificationStatus: true } },
} satisfies Prisma.UserSelect;

export async function readSessionAccount(token: string | undefined, db: Pick<Prisma.TransactionClient, "session"> = prisma) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const result = await db.session.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    select: { expiresAt: true, user: { select: accessSelect } },
  });
  return result?.user.isActive && result.expiresAt.getTime() > Date.now() ? result.user : null;
}
