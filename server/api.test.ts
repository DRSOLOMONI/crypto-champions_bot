import { describe, it, expect, beforeEach, vi } from 'vitest';
import { appRouter } from './routers';
import type { TrpcContext } from './_core/context';

// Mock database functions
vi.mock('./db', () => ({
  getRecentTrades: vi.fn().mockResolvedValue([
    {
      id: 1,
      tradeId: '123',
      symbol: 'BTCUSDT',
      price: '45000.00',
      quantity: '0.5',
      amount: '22500.00',
      flowType: 'inflow',
      isBuyerMaker: 0,
      tradeTime: new Date(),
      createdAt: new Date(),
    },
  ]),
  getTradesSince: vi.fn().mockResolvedValue([]),
  getRecentAlerts: vi.fn().mockResolvedValue([
    {
      id: 1,
      alertType: 'large_trade',
      message: 'Large INFLOW: $22500.00 at $45000.00',
      severity: 'warning',
      metadata: JSON.stringify({ amount: 22500, price: 45000 }),
      createdAt: new Date(),
    },
  ]),
  getAlertsSince: vi.fn().mockResolvedValue([]),
  getFlowStats: vi.fn().mockResolvedValue([
    {
      id: 1,
      timeWindow: 60,
      timestamp: new Date(),
      totalInflow: '50000.00',
      totalOutflow: '30000.00',
      netFlow: '20000.00',
      tradeCount: 10,
      createdAt: new Date(),
    },
  ]),
  getUserSettings: vi.fn().mockResolvedValue({
    id: 1,
    userId: 1,
    largeTradeThreshold: '100000.00',
    netFlowThreshold: '0.20',
    volumeSpikeMultiplier: '2.00',
    createdAt: new Date(),
    updatedAt: new Date(),
  }),
  upsertUserSettings: vi.fn().mockResolvedValue(undefined),
}));

function createTestContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: 'test-user',
      email: 'test@example.com',
      name: 'Test User',
      loginMethod: 'manus',
      role: 'user',
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: 'https',
      headers: {},
    } as any,
    res: {
      clearCookie: vi.fn(),
    } as any,
  };
}

describe('Money Flow API', () => {
  let ctx: TrpcContext;
  let caller: ReturnType<typeof appRouter.createCaller>;

  beforeEach(() => {
    ctx = createTestContext();
    caller = appRouter.createCaller(ctx);
  });

  describe('trades.recent', () => {
    it('should fetch recent trades', async () => {
      const result = await caller.trades.recent({ limit: 100 });
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      
      if (result.length > 0) {
        const trade = result[0];
        expect(trade).toHaveProperty('tradeId');
        expect(trade).toHaveProperty('price');
        expect(trade).toHaveProperty('quantity');
        expect(trade).toHaveProperty('amount');
        expect(trade).toHaveProperty('flowType');
        expect(['inflow', 'outflow']).toContain(trade.flowType);
      }
    });

    it('should respect limit parameter', async () => {
      const result = await caller.trades.recent({ limit: 50 });
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('alerts.recent', () => {
    it('should fetch recent alerts', async () => {
      const result = await caller.alerts.recent({ limit: 50 });
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);
      
      if (result.length > 0) {
        const alert = result[0];
        expect(alert).toHaveProperty('alertType');
        expect(alert).toHaveProperty('message');
        expect(alert).toHaveProperty('severity');
        expect(['large_trade', 'net_flow_imbalance', 'volume_spike']).toContain(alert.alertType);
        expect(['info', 'warning', 'critical']).toContain(alert.severity);
      }
    });

    it('should parse metadata as JSON', async () => {
      const result = await caller.alerts.recent({ limit: 50 });
      
      if (result.length > 0) {
        const alert = result[0];
        if (alert.metadata) {
          expect(typeof alert.metadata).toBe('object');
        }
      }
    });
  });

  describe('stats.flowByWindow', () => {
    it('should fetch flow statistics for 1-minute window', async () => {
      const result = await caller.stats.flowByWindow({ 
        timeWindow: 60,
        limit: 100
      });
      
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      
      if (result.length > 0) {
        const stat = result[0];
        expect(stat).toHaveProperty('timeWindow');
        expect(stat).toHaveProperty('totalInflow');
        expect(stat).toHaveProperty('totalOutflow');
        expect(stat).toHaveProperty('netFlow');
        expect(stat).toHaveProperty('tradeCount');
        expect(stat.timeWindow).toBe(60);
      }
    });

    it('should fetch flow statistics for 5-minute window', async () => {
      const result = await caller.stats.flowByWindow({ 
        timeWindow: 300,
        limit: 100
      });
      
      expect(Array.isArray(result)).toBe(true);
    });

    it('should fetch flow statistics for 15-minute window', async () => {
      const result = await caller.stats.flowByWindow({ 
        timeWindow: 900,
        limit: 100
      });
      
      expect(Array.isArray(result)).toBe(true);
    });

    it('should reject invalid time windows', async () => {
      try {
        await caller.stats.flowByWindow({ 
          timeWindow: 120,
          limit: 100
        });
        expect.fail('Should have thrown validation error');
      } catch (error: any) {
        expect(error.message).toContain('Invalid input');
      }
    });
  });

  describe('settings', () => {
    it('should get user settings', async () => {
      const result = await caller.settings.get();
      
      expect(result).toBeDefined();
      expect(result).toHaveProperty('largeTradeThreshold');
      expect(result).toHaveProperty('netFlowThreshold');
      expect(result).toHaveProperty('volumeSpikeMultiplier');
      expect(typeof result.largeTradeThreshold).toBe('number');
      expect(typeof result.netFlowThreshold).toBe('number');
      expect(typeof result.volumeSpikeMultiplier).toBe('number');
    });

    it('should update user settings', async () => {
      const result = await caller.settings.update({
        largeTradeThreshold: 50000,
        netFlowThreshold: 0.25,
      });
      
      expect(result).toEqual({ success: true });
    });

    it('should validate threshold values', async () => {
      try {
        await caller.settings.update({
          largeTradeThreshold: -1000,
        });
        expect.fail('Should have thrown validation error');
      } catch (error: any) {
        expect(error.message).toContain('too_small');
      }
    });

    it('should validate net flow threshold range', async () => {
      try {
        await caller.settings.update({
          netFlowThreshold: 1.5,
        });
        expect.fail('Should have thrown validation error');
      } catch (error: any) {
        expect(error.message).toContain('too_big');
      }
    });
  });

  describe('auth', () => {
    it('should return current user', async () => {
      const result = await caller.auth.me();
      
      expect(result).toBeDefined();
      expect(result.id).toBe(1);
      expect(result.openId).toBe('test-user');
      expect(result.email).toBe('test@example.com');
    });

    it('should logout user', async () => {
      const result = await caller.auth.logout();
      
      expect(result).toEqual({ success: true });
      expect(ctx.res.clearCookie).toHaveBeenCalled();
    });
  });
});
