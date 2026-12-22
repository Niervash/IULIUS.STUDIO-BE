import { Router } from "express";
import type { Request, Response } from "express";
import { prisma } from "../../lib/db.js";
import { getBody, requireEmail } from "../../lib/http.js";
import { asyncRoute } from "../../lib/route.js";

export const newsletterRouter = Router();

newsletterRouter.post(
  "/",
  asyncRoute(async (req: Request, res: Response) => {
    const email = requireEmail(getBody(req.body), "email", "Email");
    await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: { active: true, subscribedAt: new Date() },
      create: { email, active: true, subscribedAt: new Date() },
    });
    res.status(201).json({ subscribed: true, email });
  }),
);
