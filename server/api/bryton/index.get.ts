import { prisma } from "../../utils/db";

export default defineEventHandler(async event => {
  const { user: { id: userId } } = await requireUserSession(event);
  setResponseHeader(event, "Cache-Control", "no-store");
  if (userId !== Number(process.env.BEST_RIDE_BRYTON_USER_ID)) return [];
  const rows = await prisma.brytonRide.findMany({
    where: { userId },
    orderBy: { activityDate: "desc" },
    take: 30,
  });
  return rows.map(({ sourceId, activityDate, session }) => ({
    sourceId, activityDate, km: Number((session as Record<string, unknown>).total_distance).toFixed(2),
  }));
});
