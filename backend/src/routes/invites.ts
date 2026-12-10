import { Router } from "express";
import { prisma } from "../db.js";
import { HttpError } from "../http.js";

// Invites sent TO the logged-in user. Mounted behind requireAuth.
// Invites are matched by email, so the user must have proven they own that address:
// otherwise anyone could sign up as boss@company.com and walk into their workspaces.
export const invitesRouter = Router();

async function findMyInvite(userId: string, inviteId: string) {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!me.email_verified) throw new HttpError(403, "Verify your email address first");
  const invite = await prisma.invite.findUnique({ where: { id: inviteId }, include: { workspace: true } });
  if (!invite || invite.email !== me.email || invite.accepted) throw new HttpError(404, "Invite not found");
  return { me, invite };
}

invitesRouter.get("/", async (req, res) => {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId } });
  if (!me.email_verified) return res.json([]); // hidden until verified (the app shows a "verify" banner)
  const invites = await prisma.invite.findMany({
    where: { email: me.email, accepted: false },
    include: { workspace: true, invited_by: { select: { id: true, name: true } } },
    orderBy: { created_at: "desc" },
  });
  res.json(invites);
});

invitesRouter.post("/:id/accept", async (req, res) => {
  const { me, invite } = await findMyInvite(req.userId, req.params.id);
  await prisma.$transaction([
    prisma.membership.create({ data: { user_id: me.id, workspace_id: invite.workspace_id } }),
    prisma.invite.update({ where: { id: invite.id }, data: { accepted: true } }),
    prisma.notification.create({
      data: { user_id: invite.invited_by_id, text: `${me.name} joined ${invite.workspace.name}` },
    }),
  ]);
  res.json(invite.workspace);
});

invitesRouter.post("/:id/decline", async (req, res) => {
  const { invite } = await findMyInvite(req.userId, req.params.id);
  await prisma.invite.delete({ where: { id: invite.id } });
  res.status(204).end();
});
