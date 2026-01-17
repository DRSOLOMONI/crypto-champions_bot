import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, decimal, bigint } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// Money flow tracking tables
export const trades = mysqlTable("trades", {
  id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
  tradeId: varchar("tradeId", { length: 64 }).notNull().unique(),
  symbol: varchar("symbol", { length: 20 }).notNull().default("BTCUSDT"),
  price: decimal("price", { precision: 20, scale: 8 }).notNull(),
  quantity: decimal("quantity", { precision: 20, scale: 8 }).notNull(),
  amount: decimal("amount", { precision: 30, scale: 2 }).notNull(),
  flowType: mysqlEnum("flowType", ["inflow", "outflow"]).notNull(),
  isBuyerMaker: int("isBuyerMaker").notNull(),
  tradeTime: timestamp("tradeTime").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Trade = typeof trades.$inferSelect;
export type InsertTrade = typeof trades.$inferInsert;

export const flowStats = mysqlTable("flowStats", {
  id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
  timeWindow: int("timeWindow").notNull(), // 60, 300, 900 seconds
  timestamp: timestamp("timestamp").notNull(),
  totalInflow: decimal("totalInflow", { precision: 30, scale: 2 }).notNull().default("0"),
  totalOutflow: decimal("totalOutflow", { precision: 30, scale: 2 }).notNull().default("0"),
  netFlow: decimal("netFlow", { precision: 30, scale: 2 }).notNull().default("0"),
  tradeCount: int("tradeCount").notNull().default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FlowStat = typeof flowStats.$inferSelect;
export type InsertFlowStat = typeof flowStats.$inferInsert;

export const alerts = mysqlTable("alerts", {
  id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
  alertType: mysqlEnum("alertType", ["large_trade", "net_flow_imbalance", "volume_spike"]).notNull(),
  message: text("message").notNull(),
  severity: mysqlEnum("severity", ["info", "warning", "critical"]).notNull().default("info"),
  metadata: text("metadata"), // JSON string
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = typeof alerts.$inferInsert;

export const userSettings = mysqlTable("userSettings", {
  id: bigint("id", { mode: "number" }).autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  largeTradeThreshold: decimal("largeTradeThreshold", { precision: 20, scale: 2 }).notNull().default("100000"),
  netFlowThreshold: decimal("netFlowThreshold", { precision: 5, scale: 2 }).notNull().default("0.20"),
  volumeSpikeMultiplier: decimal("volumeSpikeMultiplier", { precision: 5, scale: 2 }).notNull().default("2.00"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserSettings = typeof userSettings.$inferSelect;
export type InsertUserSettings = typeof userSettings.$inferInsert;
