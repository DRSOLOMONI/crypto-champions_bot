import WebSocket from 'ws';
import { EventEmitter } from 'events';
import { insertTrade, insertFlowStat, insertAlert } from './db';
import { Trade as DBTrade } from '../drizzle/schema';

export interface TradeData {
  e: string; // event type
  E: number; // event time
  s: string; // symbol
  t: number; // trade id
  p: string; // price
  q: string; // quantity
  T: number; // trade time
  m: boolean; // is buyer maker
  M: boolean; // ignore
}

export interface ProcessedTrade {
  tradeId: string;
  price: number;
  quantity: number;
  amount: number;
  flowType: 'inflow' | 'outflow';
  timestamp: Date;
}

export interface FlowMetrics {
  timeWindow: number;
  totalInflow: number;
  totalOutflow: number;
  netFlow: number;
  tradeCount: number;
  timestamp: Date;
}

export class BinanceProcessor extends EventEmitter {
  private ws: WebSocket | null = null;
  private url = 'wss://stream.binance.com:9443/ws/btcusdt@trade';
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private isRunning = false;
  
  // In-memory trade buffer for aggregation
  private trades: ProcessedTrade[] = [];
  private timeWindows = [60, 300, 900]; // 1min, 5min, 15min
  private volumeHistory: Map<number, number[]> = new Map();
  
  // Configuration
  private config = {
    largeTradeThreshold: 100000,
    netFlowThreshold: 0.20,
    volumeSpikeMultiplier: 2.0,
  };

  constructor(config?: Partial<typeof BinanceProcessor.prototype.config>) {
    super();
    if (config) {
      this.config = { ...this.config, ...config };
    }
    
    // Initialize volume history
    this.timeWindows.forEach(window => {
      this.volumeHistory.set(window, []);
    });
  }

  async start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.reconnectAttempts = 0;
    this.connect();
  }

  stop() {
    this.isRunning = false;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private connect() {
    try {
      this.ws = new WebSocket(this.url, {
        perMessageDeflate: false,
      });

      this.ws.on('open', () => {
        console.log('[Binance] Connected to WebSocket');
        this.reconnectAttempts = 0;
        this.emit('connected');
      });

      this.ws.on('message', (data: string) => {
        try {
          const tradeData = JSON.parse(data) as TradeData;
          if (tradeData.e === 'trade') {
            this.processTrade(tradeData);
          }
        } catch (error) {
          console.error('[Binance] Error parsing message:', error);
        }
      });

      this.ws.on('close', () => {
        console.log('[Binance] WebSocket closed');
        this.emit('disconnected');
        this.handleReconnect();
      });

      this.ws.on('error', (error: Error) => {
        console.error('[Binance] WebSocket error:', error);
        this.emit('error', error);
      });

      this.ws.on('ping', () => {
        if (this.ws) {
          this.ws.pong();
        }
      });
    } catch (error: any) {
      console.error('[Binance] Connection error:', error);
      this.handleReconnect();
    }
  }

  private handleReconnect() {
    if (!this.isRunning) return;
    
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = Math.min(this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1), 30000);
      console.log(`[Binance] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      
      setTimeout(() => {
        this.connect();
      }, delay);
    } else {
      console.error('[Binance] Max reconnection attempts reached');
      this.emit('failed');
    }
  }

  private processTrade(tradeData: TradeData) {
    const price = parseFloat(tradeData.p);
    const quantity = parseFloat(tradeData.q);
    const amount = price * quantity;
    const timestamp = new Date(tradeData.T);

    // Classify as inflow or outflow
    // If buyer is NOT maker (m=false), buyer is taker = aggressive buying = INFLOW
    // If buyer IS maker (m=true), seller is taker = aggressive selling = OUTFLOW
    const flowType: 'inflow' | 'outflow' = tradeData.m ? 'outflow' : 'inflow';

    const trade: ProcessedTrade = {
      tradeId: tradeData.t.toString(),
      price,
      quantity,
      amount,
      flowType,
      timestamp,
    };

    // Store in buffer
    this.trades.push(trade);

    // Emit trade event
    this.emit('trade', trade);

    // Check for large trade alert
    if (amount >= this.config.largeTradeThreshold) {
      this.emitAlert('large_trade', `Large ${flowType.toUpperCase()}: $${amount.toFixed(2)} at $${price.toFixed(2)}`, {
        amount,
        price,
        quantity,
        flowType,
      });
    }

    // Analyze time windows
    this.analyzeTimeWindows();

    // Persist to database
    this.persistTrade(trade, tradeData.m);
  }

  private analyzeTimeWindows() {
    const now = new Date();

    for (const windowSeconds of this.timeWindows) {
      const windowStart = new Date(now.getTime() - windowSeconds * 1000);

      // Filter trades in window
      const windowTrades = this.trades.filter(t => t.timestamp >= windowStart);

      if (windowTrades.length === 0) continue;

      // Calculate metrics
      const totalInflow = windowTrades
        .filter(t => t.flowType === 'inflow')
        .reduce((sum, t) => sum + t.amount, 0);

      const totalOutflow = windowTrades
        .filter(t => t.flowType === 'outflow')
        .reduce((sum, t) => sum + t.amount, 0);

      const totalVolume = totalInflow + totalOutflow;
      const netFlow = totalInflow - totalOutflow;

      if (totalVolume === 0) continue;

      const netFlowRatio = netFlow / totalVolume;

      // Track volume for spike detection
      const history = this.volumeHistory.get(windowSeconds) || [];
      history.push(totalVolume);
      if (history.length > 10) history.shift();
      this.volumeHistory.set(windowSeconds, history);

      // Check for net flow imbalance
      if (Math.abs(netFlowRatio) >= this.config.netFlowThreshold) {
        const direction = netFlow > 0 ? 'INFLOW' : 'OUTFLOW';
        this.emitAlert('net_flow_imbalance', `Strong ${direction} detected in ${windowSeconds}s window (${(netFlowRatio * 100).toFixed(1)}%)`, {
          timeWindow: windowSeconds,
          netFlow,
          netFlowRatio,
          totalInflow,
          totalOutflow,
        });
      }

      // Check for volume spike
      if (history.length >= 3) {
        const avgVolume = history.slice(0, -1).reduce((a, b) => a + b, 0) / (history.length - 1);
        if (avgVolume > 0 && totalVolume >= avgVolume * this.config.volumeSpikeMultiplier) {
          this.emitAlert('volume_spike', `Volume spike in ${windowSeconds}s window (${(totalVolume / avgVolume).toFixed(2)}x)`, {
            timeWindow: windowSeconds,
            currentVolume: totalVolume,
            averageVolume: avgVolume,
            multiplier: totalVolume / avgVolume,
          });
        }
      }

      // Persist stats every 10 trades to reduce database load
      if (windowTrades.length % 10 === 0) {
        this.persistFlowStats({
          timeWindow: windowSeconds,
          totalInflow,
          totalOutflow,
          netFlow,
          tradeCount: windowTrades.length,
          timestamp: now,
        });
      }
    }

    // Clean old trades (keep last 15 minutes)
    const cutoff = new Date(now.getTime() - 900 * 1000);
    this.trades = this.trades.filter(t => t.timestamp >= cutoff);
  }

  private emitAlert(type: 'large_trade' | 'net_flow_imbalance' | 'volume_spike', message: string, metadata: any) {
    this.emit('alert', { type, message, metadata, timestamp: new Date() });
    
    // Persist to database
    this.persistAlert(type, message, metadata);
  }

  private async persistTrade(trade: ProcessedTrade, isBuyerMaker: boolean) {
    try {
      await insertTrade({
        tradeId: trade.tradeId,
        symbol: 'BTCUSDT',
        price: trade.price.toString(),
        quantity: trade.quantity.toString(),
        amount: trade.amount.toString(),
        flowType: trade.flowType,
        isBuyerMaker: isBuyerMaker ? 1 : 0,
        tradeTime: trade.timestamp,
      });
    } catch (error) {
      console.error('[Database] Error persisting trade:', error);
    }
  }

  private async persistFlowStats(stats: FlowMetrics) {
    try {
      await insertFlowStat({
        timeWindow: stats.timeWindow,
        timestamp: stats.timestamp,
        totalInflow: stats.totalInflow.toString(),
        totalOutflow: stats.totalOutflow.toString(),
        netFlow: stats.netFlow.toString(),
        tradeCount: stats.tradeCount,
      });
    } catch (error) {
      console.error('[Database] Error persisting flow stats:', error);
    }
  }

  private async persistAlert(type: string, message: string, metadata: any) {
    try {
      await insertAlert({
        alertType: type as any,
        message,
        severity: type === 'large_trade' ? 'warning' : 'info',
        metadata: JSON.stringify(metadata),
      });
    } catch (error) {
      console.error('[Database] Error persisting alert:', error);
    }
  }

  setConfig(config: Partial<typeof this.config>) {
    this.config = { ...this.config, ...config };
  }

  getMetrics() {
    const now = new Date();
    const metrics: Record<number, FlowMetrics> = {};

    for (const windowSeconds of this.timeWindows) {
      const windowStart = new Date(now.getTime() - windowSeconds * 1000);
      const windowTrades = this.trades.filter(t => t.timestamp >= windowStart);

      if (windowTrades.length === 0) continue;

      const totalInflow = windowTrades
        .filter(t => t.flowType === 'inflow')
        .reduce((sum, t) => sum + t.amount, 0);

      const totalOutflow = windowTrades
        .filter(t => t.flowType === 'outflow')
        .reduce((sum, t) => sum + t.amount, 0);

      metrics[windowSeconds] = {
        timeWindow: windowSeconds,
        totalInflow,
        totalOutflow,
        netFlow: totalInflow - totalOutflow,
        tradeCount: windowTrades.length,
        timestamp: now,
      };
    }

    return metrics;
  }
}

export default BinanceProcessor;
