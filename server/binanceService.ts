import BinanceProcessor from './binanceProcessor';

let processorInstance: BinanceProcessor | null = null;
let isStarting = false;

export function getBinanceProcessor(): BinanceProcessor {
  if (!processorInstance) {
    processorInstance = new BinanceProcessor({
      largeTradeThreshold: 100000,
      netFlowThreshold: 0.20,
      volumeSpikeMultiplier: 2.0,
    });
  }
  return processorInstance;
}

export async function startBinanceProcessor() {
  if (isStarting || (processorInstance && processorInstance['isRunning'])) {
    return;
  }

  isStarting = true;
  try {
    const processor = getBinanceProcessor();
    
    // Setup event listeners
    processor.on('connected', () => {
      console.log('[Service] Binance processor connected');
    });

    processor.on('disconnected', () => {
      console.log('[Service] Binance processor disconnected');
    });

    processor.on('trade', (trade) => {
      // Trade processed, data is being persisted in the processor
    });

    processor.on('alert', (alert) => {
      console.log('[Service] Alert:', alert.type, alert.message);
    });

    processor.on('error', (error) => {
      console.error('[Service] Processor error:', error);
    });

    processor.on('failed', () => {
      console.error('[Service] Processor failed to reconnect');
    });

    // Start the processor
    await processor.start();
    console.log('[Service] Binance processor started');
  } finally {
    isStarting = false;
  }
}

export function stopBinanceProcessor() {
  if (processorInstance) {
    processorInstance.stop();
    console.log('[Service] Binance processor stopped');
  }
}

export function setBinanceProcessorConfig(config: any) {
  const processor = getBinanceProcessor();
  processor.setConfig(config);
}

export function getBinanceProcessorMetrics() {
  const processor = getBinanceProcessor();
  return processor.getMetrics();
}
