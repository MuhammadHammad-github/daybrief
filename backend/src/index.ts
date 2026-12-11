import "dotenv/config"; // must be first: loads .env before anything reads process.env
import express from "express";
import { requireAuth } from "./auth.js";
import { errorHandler } from "./http.js";
import { authRouter } from "./routes/auth.js";
import { workspacesRouter } from "./routes/workspaces.js";
import { invitesRouter } from "./routes/invites.js";
import { notificationsRouter } from "./routes/notifications.js";
import { startScheduledJobs } from "./reminders.js";

if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing from .env");

const app = express();

// No CORS needed: the browser never calls this API directly. The Next.js frontend
// proxies /api/* to it (see frontend/next.config.ts), so the cookie stays first-party.
app.use(express.json());

// Cheap uptime check (no DB). Ping it every ~10 min so a free host doesn't put the server to sleep.
app.get("/health", (_req, res) => void res.send("ok"));

app.use("/auth", authRouter);
app.use("/workspaces", requireAuth, workspacesRouter);
app.use("/invites", requireAuth, invitesRouter);
app.use("/notifications", requireAuth, notificationsRouter);

app.use(errorHandler); // must be last

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));

// ponytail: runs inside the API process, checking every 5 minutes. Fine for one server;
// with several, the atomic claim in reminders.ts still prevents duplicate emails.
startScheduledJobs();
