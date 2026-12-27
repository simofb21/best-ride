import { z } from "zod";
import { prisma } from "../../utils/db";
import { brytonRide, validTerraSignature } from "../../utils/bryton";

export default defineEventHandler(async event => {
  const secret = process.env.TERRA_SIGNING_SECRET;
  const externalId = process.env.TERRA_BRYTON_USER_ID;
  const userId = Number(process.env.BEST_RIDE_BRYTON_USER_ID);
  if (!secret || !externalId || !Number.isSafeInteger(userId) || userId < 1)
    throw createError({ statusCode: 404 });

  const limit = 8 * 1024 * 1024;
  if (Number(getHeader(event, "content-length")) > limit) throw createError({ statusCode: 413 });
  const raw = await readRawBody(event, false);
  if (raw && raw.length > limit) throw createError({ statusCode: 413 });
  if (!raw || !validTerraSignature(raw, getHeader(event, "terra-signature") ?? "", secret))
    throw createError({ statusCode: 401 });

  let rides;
  try {
    const body = JSON.parse(raw.toString("utf8"));
    if (body.type !== "activity" || body.user?.user_id !== externalId) return { received: 0 };
    if (!["BRYTON", "BRYTONSPORT"].includes(body.user.provider))
      throw new Error("Unexpected provider");
    rides = z.array(z.unknown()).max(100).parse(body.data).map(item => brytonRide(item, userId));
  } catch {
    throw createError({ statusCode: 400, statusMessage: "Invalid Bryton activity" });
  }
  const user = await prisma.user.findFirst({ where: { id: userId, privacyAcceptedAt: { not: null } }, select: { id: true } });
  if (!user || !rides.length) return { received: 0 };
  const existing = await prisma.activity.findMany({
    where: { userId, activityDate: { in: rides.map(ride => ride.activityDate) } },
    select: { activityDate: true },
  });
  const saved = new Set(existing.map(row => row.activityDate.getTime()));
  const result = await prisma.brytonRide.createMany({
    data: rides.filter(ride => !saved.has(ride.activityDate.getTime())),
    skipDuplicates: true,
  });
  return { received: result.count };
});
