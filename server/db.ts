import { eq, desc, gte, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, trades, flowStats, alerts, userSettings, Trade, FlowStat, Alert, UserSettings } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Money flow tracking functions
export async function insertTrade(trade: typeof trades.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(trades).values(trade);
}

export async function getRecentTrades(limit: number = 100) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(trades).orderBy(desc(trades.createdAt)).limit(limit);
}

export async function getTradesSince(timestamp: Date) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(trades).where(gte(trades.tradeTime, timestamp)).orderBy(desc(trades.tradeTime));
}

export async function insertFlowStat(stat: typeof flowStats.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(flowStats).values(stat);
}

export async function getFlowStats(timeWindow: number, limit: number = 288) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select()
    .from(flowStats)
    .where(eq(flowStats.timeWindow, timeWindow))
    .orderBy(desc(flowStats.timestamp))
    .limit(limit);
}

export async function insertAlert(alert: typeof alerts.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  await db.insert(alerts).values(alert);
}

export async function getRecentAlerts(limit: number = 50) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(alerts).orderBy(desc(alerts.createdAt)).limit(limit);
}

export async function getAlertsSince(timestamp: Date) {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(alerts).where(gte(alerts.createdAt, timestamp)).orderBy(desc(alerts.createdAt));
}

export async function getUserSettings(userId: number) {
  const db = await getDb();
  if (!db) return null;
  
  const result = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function upsertUserSettings(userId: number, settings: Partial<Omit<typeof userSettings.$inferInsert, 'userId'>>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const existing = await getUserSettings(userId);
  
  if (existing) {
    await db.update(userSettings)
      .set({ ...settings, updatedAt: new Date() })
      .where(eq(userSettings.userId, userId));
  } else {
    await db.insert(userSettings).values({
      userId,
      ...settings,
    } as any);
  }
}
