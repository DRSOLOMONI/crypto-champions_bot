import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import { getRecentTrades, getRecentAlerts, getFlowStats, getUserSettings, upsertUserSettings, getTradesSince, getAlertsSince } from "./db";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // Money flow tracking API
  trades: router({
    recent: publicProcedure
      .input(z.object({ limit: z.number().max(500).default(100) }).optional())
      .query(async ({ input }) => {
        const trades = await getRecentTrades(input?.limit || 100);
        return trades.map(t => ({
          ...t,
          price: parseFloat(t.price as any),
          quantity: parseFloat(t.quantity as any),
          amount: parseFloat(t.amount as any),
        }));
      }),
    
    since: publicProcedure
      .input(z.object({ timestamp: z.date() }))
      .query(async ({ input }) => {
        const trades = await getTradesSince(input.timestamp);
        return trades.map(t => ({
          ...t,
          price: parseFloat(t.price as any),
          quantity: parseFloat(t.quantity as any),
          amount: parseFloat(t.amount as any),
        }));
      }),
  }),

  alerts: router({
    recent: publicProcedure
      .input(z.object({ limit: z.number().max(200).default(50) }).optional())
      .query(async ({ input }) => {
        const alerts = await getRecentAlerts(input?.limit || 50);
        return alerts.map(a => ({
          ...a,
          metadata: a.metadata ? JSON.parse(a.metadata) : null,
        }));
      }),
    
    since: publicProcedure
      .input(z.object({ timestamp: z.date() }))
      .query(async ({ input }) => {
        const alerts = await getAlertsSince(input.timestamp);
        return alerts.map(a => ({
          ...a,
          metadata: a.metadata ? JSON.parse(a.metadata) : null,
        }));
      }),
  }),

  stats: router({
    flowByWindow: publicProcedure
      .input(z.object({ 
        timeWindow: z.number().refine(w => [60, 300, 900].includes(w)),
        limit: z.number().max(1000).default(288)
      }))
      .query(async ({ input }) => {
        const stats = await getFlowStats(input.timeWindow, input.limit);
        return stats.map(s => ({
          ...s,
          totalInflow: parseFloat(s.totalInflow as any),
          totalOutflow: parseFloat(s.totalOutflow as any),
          netFlow: parseFloat(s.netFlow as any),
        }));
      }),
  }),

  settings: router({
    get: protectedProcedure
      .query(async ({ ctx }) => {
        const settings = await getUserSettings(ctx.user.id);
        if (!settings) {
          return {
            largeTradeThreshold: 100000,
            netFlowThreshold: 0.20,
            volumeSpikeMultiplier: 2.00,
          };
        }
        return {
          largeTradeThreshold: parseFloat(settings.largeTradeThreshold as any),
          netFlowThreshold: parseFloat(settings.netFlowThreshold as any),
          volumeSpikeMultiplier: parseFloat(settings.volumeSpikeMultiplier as any),
        };
      }),
    
    update: protectedProcedure
      .input(z.object({
        largeTradeThreshold: z.number().positive().optional(),
        netFlowThreshold: z.number().min(0).max(1).optional(),
        volumeSpikeMultiplier: z.number().positive().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const updates: Record<string, string | undefined> = {};
        if (input.largeTradeThreshold !== undefined) updates.largeTradeThreshold = input.largeTradeThreshold.toString();
        if (input.netFlowThreshold !== undefined) updates.netFlowThreshold = input.netFlowThreshold.toString();
        if (input.volumeSpikeMultiplier !== undefined) updates.volumeSpikeMultiplier = input.volumeSpikeMultiplier.toString();
        
        if (Object.keys(updates).length > 0) {
          await upsertUserSettings(ctx.user.id, updates);
        }
        return { success: true };
      }),
  }),
});

export type AppRouter = typeof appRouter;
