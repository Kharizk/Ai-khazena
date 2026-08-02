import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area 
} from 'recharts';
import { TrendingUp, TrendingDown, Wallet, CreditCard, BarChart3, CalendarDays, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface DashboardChartsProps {
  currentSummary: {
    netSales: number;
    totalSales: number;
    totalReturns: number;
    totalNetworks: number;
    actualCash: number;
    expectedCash: number;
    difference: number;
    totalInvoices: number;
    totalExpenses: number;
  };
  history?: any[];
  formatNum: (num: number) => string;
}

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  currentSummary,
  history = [],
  formatNum
}) => {
  // 1. Calculate Yesterday Comparison
  const yesterdaySnapshot = history.length > 0 ? history[0] : null;
  const yesterdayNetSales = yesterdaySnapshot ? (yesterdaySnapshot.summary?.netSales || yesterdaySnapshot.netSales || 0) : 0;
  
  let salesDiffPercent = 0;
  let isSalesIncreased = true;
  if (yesterdayNetSales > 0) {
    salesDiffPercent = Math.round(((currentSummary.netSales - yesterdayNetSales) / yesterdayNetSales) * 100);
    isSalesIncreased = salesDiffPercent >= 0;
  } else if (currentSummary.netSales > 0) {
    salesDiffPercent = 100;
    isSalesIncreased = true;
  }

  // 2. Prepare 7-Day Sales Trend Data
  const recentHistory = (history || []).slice(0, 6).reverse();
  const trendData = recentHistory.map((h, i) => {
    const net = h.summary?.netSales || h.netSales || 0;
    const dateStr = h.date ? (h.date.length > 5 ? h.date.substring(0, 5) : h.date) : `يوم ${i + 1}`;
    return {
      date: dateStr,
      sales: net,
      cash: h.summary?.actualCash || h.actualCash || 0
    };
  });

  // Always append Today
  trendData.push({
    date: 'اليوم',
    sales: currentSummary.netSales,
    cash: currentSummary.actualCash
  });

  // 3. Payment Method Distribution (Cash vs Network)
  const cashSales = Math.max(0, currentSummary.netSales - currentSummary.totalNetworks);
  const paymentMethodData = [
    { name: 'النقدية (كاش)', value: cashSales, color: '#10b981' },
    { name: 'الشبكة والبطاقات', value: currentSummary.totalNetworks, color: '#f59e0b' },
  ];

  const totalPayment = cashSales + currentSummary.totalNetworks;
  const cashPercentage = totalPayment > 0 ? Math.round((cashSales / totalPayment) * 100) : 0;
  const networkPercentage = totalPayment > 0 ? Math.round((currentSummary.totalNetworks / totalPayment) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Visual Analytics Header & Quick Stats Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Yesterday Comparison Badge Card */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
              أداء اليوم مقارنة بأمس
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black text-slate-800 dark:text-white font-mono">
                {formatNum(currentSummary.netSales)} <span className="text-xs text-slate-400">ر.س</span>
              </span>
              <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full ${
                isSalesIncreased 
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800' 
                  : 'bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
              }`}>
                {isSalesIncreased ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                <span>{isSalesIncreased ? `+${salesDiffPercent}%` : `${salesDiffPercent}%`}</span>
              </span>
            </div>
          </div>
          <div className="text-left text-xs text-slate-400 font-mono">
            <span>مبيعات أمس:</span>
            <span className="block font-bold text-slate-700 dark:text-slate-300">{formatNum(yesterdayNetSales)} ر.س</span>
          </div>
        </div>

        {/* Cash Ratio Badge */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
              نسبة التحصيل النقدي (الكاش)
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                {cashPercentage}%
              </span>
              <span className="text-xs text-slate-400 font-mono">({formatNum(cashSales)} ر.س)</span>
            </div>
          </div>
          <div className="w-10 h-10 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center">
            <Wallet size={20} />
          </div>
        </div>

        {/* Network Ratio Badge */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-1">
              نسبة عمليات البطاقة والشبكة
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black text-amber-600 dark:text-amber-400 font-mono">
                {networkPercentage}%
              </span>
              <span className="text-xs text-slate-400 font-mono">({formatNum(currentSummary.totalNetworks)} ر.س)</span>
            </div>
          </div>
          <div className="w-10 h-10 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center">
            <CreditCard size={20} />
          </div>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. 7-Day Sales Trend Area Chart (2 Columns) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm flex items-center gap-2">
              <BarChart3 size={18} className="text-brand-500" />
              مبيعات ونتائج حركة الخزينة (آخر 7 أيام)
            </h4>
            <span className="text-xs text-slate-400 font-medium">مقارنة الاتجاه اليومي</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="cashGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <RechartsTooltip 
                  formatter={(value: any) => [`${formatNum(Number(value))} ر.س`]}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', border: 'none', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="sales" name="صافي المبيعات" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#salesGrad)" />
                <Area type="monotone" dataKey="cash" name="الرصيد الفعلي" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#cashGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Cash vs Network Breakdown Pie/Donut Chart (1 Column) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 flex items-center gap-2">
              <CreditCard size={18} className="text-amber-500" />
              توزيع طرق التحصيل (الكاش vs الشبكة)
            </h4>
            <p className="text-xs text-slate-400 mb-4">مقارنة نسبة النقد الكاش مقابل المقبوضات عبر الأجهزة الإلكترونية</p>
          </div>

          <div className="h-52 w-full relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={paymentMethodData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={75}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {paymentMethodData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip formatter={(val: any) => [`${formatNum(Number(val))} ر.س`]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] text-slate-400 font-bold">إجمالي المقبوضات</span>
              <span className="text-base font-black text-slate-800 dark:text-white font-mono">{formatNum(totalPayment)} <span className="text-[10px]">ر.س</span></span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-emerald-500" />
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">الكاش</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">{cashPercentage}%</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-amber-500" />
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">الشبكات</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">{networkPercentage}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
