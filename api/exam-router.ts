import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, and, desc, inArray } from "drizzle-orm";
import { authedQuery, createRouter } from "./middleware";
import { getDb } from "./queries/connection";
import { classes, classEnrollments, examAttempts } from "@db/schema";

const domainScoreSchema = z.record(
  z.string(),
  z.object({ correct: z.number().int().min(0), total: z.number().int().min(0) }),
);

export const examRouter = createRouter({
  /** Student saves a completed practice-exam attempt. */
  saveAttempt: authedQuery
    .input(
      z.object({
        subject: z.string().min(1).max(50),
        score: z.number().int().min(0),
        total: z.number().int().min(1),
        domainScores: domainScoreSchema,
        secondsUsed: z.number().int().min(0),
        timed: z.boolean(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      if (input.score > input.total) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "score exceeds total" });
      }
      const [row] = await db
        .insert(examAttempts)
        .values({
          userId: ctx.userId,
          subject: input.subject,
          score: input.score,
          total: input.total,
          domainScores: input.domainScores,
          secondsUsed: input.secondsUsed,
          timed: input.timed,
        })
        .returning();
      return { id: row.id, createdAt: row.createdAt };
    }),

  /** Student's own attempt history, newest first. */
  getMyAttempts: authedQuery
    .input(z.object({ subject: z.string().max(50).optional() }).optional())
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const rows = await db.query.examAttempts.findMany({
        where: input?.subject
          ? and(eq(examAttempts.userId, ctx.userId), eq(examAttempts.subject, input.subject))
          : eq(examAttempts.userId, ctx.userId),
        orderBy: [desc(examAttempts.createdAt)],
        limit: 50,
      });
      return rows.map((r) => ({
        id: r.id,
        subject: r.subject,
        score: r.score,
        total: r.total,
        domainScores: r.domainScores,
        secondsUsed: r.secondsUsed,
        timed: r.timed,
        createdAt: r.createdAt,
      }));
    }),

  /** Teacher view: exam attempts for every student enrolled in a class. */
  getClassExamAttempts: authedQuery
    .input(z.object({ classId: z.number().int() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const cls = await db.query.classes.findFirst({
        where: eq(classes.id, input.classId),
      });
      if (!cls || cls.teacherId !== ctx.userId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You do not own this class" });
      }

      const enrollments = await db.query.classEnrollments.findMany({
        where: eq(classEnrollments.classId, input.classId),
      });
      const studentIds = enrollments.map((e) => e.studentUserId);
      if (studentIds.length === 0) return { students: [] };

      const rows = await db.query.examAttempts.findMany({
        where: inArray(examAttempts.userId, studentIds),
        orderBy: [desc(examAttempts.createdAt)],
        limit: 500,
      });

      const byStudent = new Map<string, typeof rows>();
      for (const row of rows) {
        const list = byStudent.get(row.userId) || [];
        list.push(row);
        byStudent.set(row.userId, list);
      }

      const students = studentIds.map((id) => {
        const attempts = (byStudent.get(id) || []).map((r) => ({
          id: r.id,
          subject: r.subject,
          score: r.score,
          total: r.total,
          pct: Math.round((r.score / r.total) * 100),
          domainScores: r.domainScores as Record<string, { correct: number; total: number }>,
          secondsUsed: r.secondsUsed,
          createdAt: r.createdAt,
        }));
        const best = attempts.reduce((m, a) => Math.max(m, a.pct), 0);
        return { userId: id, attempts, attemptCount: attempts.length, bestPct: best };
      });

      return { students };
    }),
});
