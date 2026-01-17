import { useEffect, useState } from 'react';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { AlertCircle, TrendingUp, TrendingDown, Activity } from 'lucide-react';

export default function Dashboard() {
  const [selectedWindow, setSelectedWindow] = useState<60 | 300 | 900>(60);
  const [chartData, setChartData] = useState<any[]>([]);

  // Fetch flow statistics
  const { data: flowStats, isLoading: statsLoading } = trpc.stats.flowByWindow.useQuery({
    timeWindow: selectedWindow,
    limit: 100,
  }, {
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Fetch recent alerts
  const { data: alerts, isLoading: alertsLoading } = trpc.alerts.recent.useQuery({
    limit: 50,
  }, {
    refetchInterval: 3000, // Refresh every 3 seconds
  });

  // Fetch recent trades
  const { data: trades } = trpc.trades.recent.useQuery({
    limit: 20,
  }, {
    refetchInterval: 2000,
  });

  // Format chart data
  useEffect(() => {
    if (flowStats && flowStats.length > 0) {
      const formatted = flowStats.reverse().map(stat => ({
        timestamp: new Date(stat.timestamp).toLocaleTimeString(),
        inflow: Number(stat.totalInflow),
        outflow: Number(stat.totalOutflow),
        netFlow: Number(stat.netFlow),
      }));
      setChartData(formatted);
    }
  }, [flowStats]);

  // Calculate totals
  const totals = flowStats?.reduce((acc, stat) => ({
    inflow: acc.inflow + Number(stat.totalInflow),
    outflow: acc.outflow + Number(stat.totalOutflow),
  }), { inflow: 0, outflow: 0 }) || { inflow: 0, outflow: 0 };

  const netFlow = totals.inflow - totals.outflow;
  const inflowPercent = totals.inflow + totals.outflow > 0 
    ? ((totals.inflow / (totals.inflow + totals.outflow)) * 100).toFixed(1)
    : '0';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Money Flow Tracker</h1>
          <p className="text-muted-foreground">Real-time BTC/USDT analysis</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted-foreground">Live Updates</p>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-sm font-medium">Connected</span>
          </div>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Inflow</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold">${totals.inflow.toLocaleString('en-US', { maximumFractionDigits: 0 })}</p>
                <p className="text-xs text-green-600">{inflowPercent}% of volume</p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Outflow</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold">${totals.outflow.toLocaleString('en-US', { maximumFractionDigits: 0 })}</p>
                <p className="text-xs text-red-600">{(100 - parseFloat(inflowPercent)).toFixed(1)}% of volume</p>
              </div>
              <TrendingDown className="h-8 w-8 text-red-500 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Net Flow</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-2xl font-bold ${netFlow >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  ${Math.abs(netFlow).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                </p>
                <p className="text-xs text-muted-foreground">{netFlow >= 0 ? 'Buying Pressure' : 'Selling Pressure'}</p>
              </div>
              <Activity className="h-8 w-8 opacity-50" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Trades</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold">{flowStats?.reduce((sum, s) => sum + s.tradeCount, 0) || 0}</p>
                <p className="text-xs text-muted-foreground">In selected window</p>
              </div>
              <Activity className="h-8 w-8 opacity-50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts and Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Inflow vs Outflow</CardTitle>
                <Tabs value={selectedWindow.toString()} onValueChange={(v) => setSelectedWindow(Number(v) as any)}>
                  <TabsList>
                    <TabsTrigger value="60">1m</TabsTrigger>
                    <TabsTrigger value="300">5m</TabsTrigger>
                    <TabsTrigger value="900">15m</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="h-80 flex items-center justify-center text-muted-foreground">
                  Loading chart data...
                </div>
              ) : chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorInflow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorOutflow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" />
                    <YAxis />
                    <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
                    <Legend />
                    <Area type="monotone" dataKey="inflow" stackId="1" stroke="#10b981" fillOpacity={1} fill="url(#colorInflow)" />
                    <Area type="monotone" dataKey="outflow" stackId="1" stroke="#ef4444" fillOpacity={1} fill="url(#colorOutflow)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-80 flex items-center justify-center text-muted-foreground">
                  No data available
                </div>
              )}
            </CardContent>
          </Card>

          {/* Net Flow Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Net Flow Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" />
                    <YAxis />
                    <Tooltip formatter={(value) => `$${Number(value).toLocaleString()}`} />
                    <Line 
                      type="monotone" 
                      dataKey="netFlow" 
                      stroke={netFlow >= 0 ? '#10b981' : '#ef4444'} 
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-48 flex items-center justify-center text-muted-foreground">
                  No data available
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Alert Feed */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Alert Feed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {alertsLoading ? (
                <p className="text-sm text-muted-foreground">Loading alerts...</p>
              ) : alerts && alerts.length > 0 ? (
                alerts.map((alert) => (
                  <div key={alert.id} className="border-l-4 border-yellow-500 bg-yellow-50 dark:bg-yellow-950 p-3 rounded text-sm">
                    <p className="font-semibold text-yellow-900 dark:text-yellow-100">
                      {alert.alertType.replace('_', ' ').toUpperCase()}
                    </p>
                    <p className="text-yellow-800 dark:text-yellow-200 text-xs mt-1">{alert.message}</p>
                    <p className="text-yellow-700 dark:text-yellow-300 text-xs mt-1">
                      {new Date(alert.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No alerts yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Trades */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Trades</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-4">Time</th>
                  <th className="text-left py-2 px-4">Price</th>
                  <th className="text-left py-2 px-4">Quantity</th>
                  <th className="text-left py-2 px-4">Amount</th>
                  <th className="text-left py-2 px-4">Type</th>
                </tr>
              </thead>
              <tbody>
                {trades && trades.length > 0 ? (
                  trades.map((trade) => (
                    <tr key={trade.id} className="border-b hover:bg-muted/50">
                      <td className="py-2 px-4 text-xs">{new Date(trade.tradeTime).toLocaleTimeString()}</td>
                      <td className="py-2 px-4">${trade.price.toFixed(2)}</td>
                      <td className="py-2 px-4">{trade.quantity.toFixed(4)}</td>
                      <td className="py-2 px-4">${trade.amount.toLocaleString('en-US', { maximumFractionDigits: 0 })}</td>
                      <td className={`py-2 px-4 font-semibold ${trade.flowType === 'inflow' ? 'text-green-600' : 'text-red-600'}`}>
                        {trade.flowType.toUpperCase()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-4 text-center text-muted-foreground">No trades available</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
