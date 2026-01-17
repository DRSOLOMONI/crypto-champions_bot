import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import { Link } from "wouter";
import { TrendingUp, BarChart3, AlertCircle, Zap } from "lucide-react";

/**
 * Landing page for Money Flow Tracker
 * Shows features and call-to-action for login/dashboard
 */
export default function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
      {/* Navigation */}
      <nav className="border-b border-slate-700/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-8 w-8 text-blue-400" />
            <span className="text-xl font-bold">Money Flow Tracker</span>
          </div>
          <div>
            {isAuthenticated ? (
              <Link href="/dashboard">
                <Button className="bg-blue-600 hover:bg-blue-700">Dashboard</Button>
              </Link>
            ) : (
              <a href={getLoginUrl()}>
                <Button className="bg-blue-600 hover:bg-blue-700">Sign In</Button>
              </a>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center space-y-6">
          <h1 className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
            Real-Time Crypto Money Flow Analysis
          </h1>
          <p className="text-xl text-slate-300 max-w-2xl mx-auto">
            Track inflow and outflow of money in BTC/USDT trading. Get instant alerts on large trades, net flow imbalances, and volume spikes.
          </p>
          <div className="flex gap-4 justify-center">
            {isAuthenticated ? (
              <Link href="/dashboard">
                <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-lg">
                  Open Dashboard
                </Button>
              </Link>
            ) : (
              <a href={getLoginUrl()}>
                <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-lg">
                  Get Started
                </Button>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="bg-slate-800/50 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-12">Powerful Features</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Feature 1 */}
            <div className="bg-slate-700/50 rounded-lg p-6 border border-slate-600/50 hover:border-blue-500/50 transition">
              <TrendingUp className="h-8 w-8 text-blue-400 mb-4" />
              <h3 className="font-semibold text-lg mb-2">Real-Time Tracking</h3>
              <p className="text-slate-300 text-sm">
                Live WebSocket connection to Binance for instant trade data and analysis
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-slate-700/50 rounded-lg p-6 border border-slate-600/50 hover:border-blue-500/50 transition">
              <BarChart3 className="h-8 w-8 text-cyan-400 mb-4" />
              <h3 className="font-semibold text-lg mb-2">Multi-Timeframe Charts</h3>
              <p className="text-slate-300 text-sm">
                Analyze money flow across 1-minute, 5-minute, and 15-minute windows
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-slate-700/50 rounded-lg p-6 border border-slate-600/50 hover:border-blue-500/50 transition">
              <AlertCircle className="h-8 w-8 text-yellow-400 mb-4" />
              <h3 className="font-semibold text-lg mb-2">Smart Alerts</h3>
              <p className="text-slate-300 text-sm">
                Get notified about large trades, flow imbalances, and volume spikes instantly
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-slate-700/50 rounded-lg p-6 border border-slate-600/50 hover:border-blue-500/50 transition">
              <Zap className="h-8 w-8 text-green-400 mb-4" />
              <h3 className="font-semibold text-lg mb-2">Customizable Thresholds</h3>
              <p className="text-slate-300 text-sm">
                Adjust alert sensitivity and thresholds to match your trading strategy
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <h2 className="text-3xl font-bold text-center mb-12">How It Works</h2>
        <div className="grid md:grid-cols-3 gap-8">
          <div className="text-center">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">1</div>
            <h3 className="font-semibold text-lg mb-2">Connect</h3>
            <p className="text-slate-300">
              Real-time connection to Binance WebSocket API streams BTC/USDT trade data
            </p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">2</div>
            <h3 className="font-semibold text-lg mb-2">Analyze</h3>
            <p className="text-slate-300">
              Classify each trade as inflow (buying) or outflow (selling) and aggregate across timeframes
            </p>
          </div>
          <div className="text-center">
            <div className="w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center text-xl font-bold mx-auto mb-4">3</div>
            <h3 className="font-semibold text-lg mb-2">Alert</h3>
            <p className="text-slate-300">
              Receive instant notifications when significant market movements are detected
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-gradient-to-r from-blue-600 to-cyan-600 py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl font-bold">Ready to Track Money Flow?</h2>
          <p className="text-lg opacity-90">
            Start analyzing BTC/USDT trading activity in real-time. No credit card required.
          </p>
          {isAuthenticated ? (
            <Link href="/dashboard">
              <Button size="lg" className="bg-white text-blue-600 hover:bg-slate-100 text-lg">
                Go to Dashboard
              </Button>
            </Link>
          ) : (
            <a href={getLoginUrl()}>
              <Button size="lg" className="bg-white text-blue-600 hover:bg-slate-100 text-lg">
                Sign In Now
              </Button>
            </a>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-700/50 py-8 text-center text-slate-400">
        <p>© 2026 Money Flow Tracker. Real-time cryptocurrency analysis platform.</p>
      </footer>
    </div>
  );
}
