import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../http.js";

// Mounted behind requireAuth.
export const notificationsRouter = Router();

notificationsRouter.get("/", async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: { user_id: req.userId },
    orderBy: { created_at: "desc" },
    take: 50,
  });
  res.json(notifications);
});

notificationsRouter.patch("/:id/seen", async (req, res) => {
  // updateMany so the user_id filter guarantees you can only touch your own notifications
  const { count } = await prisma.notification.updateMany({
    where: { id: req.params.id, user_id: req.userId },
    data: { seen: true },
  });
  if (!count) throw new HttpError(404, "Notification not found");
  res.status(204).end();
});

notificationsRouter.patch("/seen", async (req, res) => {
  await prisma.notification.updateMany({ where: { user_id: req.userId, seen: false }, data: { seen: true } });
  res.status(204).end();
});
