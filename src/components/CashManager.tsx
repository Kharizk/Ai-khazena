import React from 'react';
import { 
  Wallet, Printer, RotateCcw, Database, Coins, Layers, 
  UserCheck, BarChart3, Activity, TrendingUp, Receipt 
} from 'lucide-react';

interface CashManagerProps {
  state: any;
  setState: React.Dispatch<React.SetStateAction<any>>;
  currentSummary: any;
  shiftInfo: {
    shiftName: string;
    cashierName: string;
    receiverName: string;
    varianceNotes: string;
  };
  setShiftInfo: React.Dispatch<React.SetStateAction<any>>;
  cashSubTab: 'calc' | 'handover' | 'summary';
  setCashSubTab: (tab: 'calc' | 'handover' | 'summary') => void;
  formatNum: (val: number) => string;
  renderTable: (title: string, field: string, icon: any, colorClass?: string, showActions?: boolean, isExpenses?: boolean) => React.ReactNode;
  defaultDenominations: any;
  showToast: (msg: string, type: 'success' | 'error') => void;
  handlePrintCashAudit: (format: 'a4' | 'thermal') => void;
}

export const CashManager: React.FC<CashManagerProps> = ({
  state,
  setState,
  currentSummary,
  shiftInfo,
  setShiftInfo,
  cashSubTab,
  setCashSubTab,
  formatNum,
  renderTable,
  defaultDenominations,
  showToast,
  handlePrintCashAudit,
}) => {
  const [showMetrics, setShowMetrics] = React.useState(() => {
    try {
      const saved = window.localStorage.getItem('cfg_cash_show_metrics');
      return saved !== null ? saved === 'true' : false;
    } catch {
      return false;
    }
  });

  const [showDenominations, setShowDenominations] = React.useState(() => {
    try {
      const saved = window.localStorage.getItem('cfg_cash_show_denominations');
      return saved !== null ? saved === 'true' : false;
    } catch {
      return false;
    }
  });

  return (
    <div className="print:block mb-6 flex flex-col gap-6">

      {/* Workspace Toggles for Cash Manager */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-xl flex flex-wrap gap-3 items-center justify-between text-xs print:hidden shadow-xs">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
          <span className="font-bold text-slate-700 dark:text-slate-300">خيارات عرض الخزينة وجرد النقدية:</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              const next = !showMetrics;
              setShowMetrics(next);
              try { window.localStorage.setItem('cfg_cash_show_metrics', String(next)); } catch {}
            }}
            className={`px-3 py-1.5 rounded-lg border font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
              showMetrics 
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/20 dark:border-indigo-900/60 dark:text-indigo-400' 
                : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700'
            }`}
          >
            <input type="checkbox" checked={showMetrics} readOnly className="pointer-events-none accent-indigo-600 rounded" />
            <span>📊 المؤشرات والتحليلات الرئيسية</span>
          </button>

          <button
            onClick={() => {
              const next = !showDenominations;
              setShowDenominations(next);
              try { window.localStorage.setItem('cfg_cash_show_denominations', String(next)); } catch {}
            }}
            className={`px-3 py-1.5 rounded-lg border font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none ${
              showDenominations 
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/20 dark:border-indigo-900/60 dark:text-indigo-400' 
                : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700'
            }`}
          >
            <input type="checkbox" checked={showDenominations} readOnly className="pointer-events-none accent-indigo-600 rounded" />
            <span>🧮 حاسبة الفئات والعملات بالتفصيل</span>
          </button>
        </div>
      </div>

      {/* Header & Action Toolbar */}
      <div className="bg-slate-900 text-white p-6 rounded-xl shadow-lg border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-500/20 text-indigo-400 p-3 rounded-xl border border-indigo-500/10">
            <Wallet size={28} />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">إدارة الخزينة والجرد الفعلي</h2>
            <p className="text-xs text-slate-400 mt-1">مطابقة عجز وفائض الصندوق، حاسبة الفئات التفاعلية، وتوثيق محاضر تسليم الورديات</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <button
            onClick={() => handlePrintCashAudit('a4')}
            className="flex-1 md:flex-initial flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <Printer size={15} /> طباعة المحضر (A4)
          </button>
          <button
            onClick={() => handlePrintCashAudit('thermal')}
            className="flex-1 md:flex-initial flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-lg transition-all border border-slate-700 active:scale-95 cursor-pointer"
          >
            <Printer size={15} /> إيصال حراري
          </button>
          <button
            onClick={() => {
              setState((prev: any) => ({ ...prev, cashDenominations: { ...defaultDenominations } }));
              showToast("تم إعادة ضبط وتفريغ حاسبة الفئات النقدية", "success");
            }}
            className="flex items-center justify-center gap-2 bg-slate-800/80 hover:bg-slate-800 text-rose-400 hover:text-rose-300 text-xs font-bold px-4 py-2.5 rounded-lg transition-all border border-slate-700 active:scale-95 cursor-pointer"
            title="تفريغ حاسبة الفئات النقدية"
          >
            <RotateCcw size={15} /> تفريغ الفئات
          </button>
        </div>
      </div>

      {/* High Fidelity Metrics Overview */}
      {showMetrics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Expected Cash */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">الرصيد الدفتري المتوقع</div>
                <div className="text-2xl font-black text-slate-800 dark:text-slate-100 font-mono tracking-tight" dir="ltr">
                  {formatNum(currentSummary.expectedCash)} <span className="text-[11px] font-bold text-slate-400">ر.س</span>
                </div>
              </div>
              <div className="p-2 bg-slate-100 dark:bg-slate-800 rounded-lg text-slate-500 dark:text-slate-400">
                <Database size={16} />
              </div>
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-3 border-t border-slate-100 dark:border-slate-800/80 pt-2 font-medium">
              الرصيد المحسوب بالكامل في النظام حالياً
            </div>
          </div>

          {/* 2. Actual Physical Cash */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-indigo-100 dark:border-indigo-950/40 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">إجمالي الكاش المجلود الفعلي</div>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight" dir="ltr">
                  {formatNum(currentSummary.physicalCash)} <span className="text-[11px] font-bold text-indigo-400">ر.س</span>
                </div>
              </div>
              <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 rounded-lg text-indigo-600 dark:text-indigo-400">
                <Coins size={16} />
              </div>
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-3 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex justify-between items-center text-xs">
              <span>الفئات: {formatNum(currentSummary.physicalDenominations)}</span>
              <span>الرزم: {formatNum(currentSummary.physicalCustomCash)}</span>
            </div>
          </div>

          {/* 3. Net Pending */}
          <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">صافي المعلقات والأموال بالخارج</div>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight" dir="ltr">
                  {formatNum(currentSummary.totalPendingOwedToUs - currentSummary.totalPendingOwedByUs)} <span className="text-[11px] font-bold text-amber-500">ر.س</span>
                </div>
              </div>
              <div className="p-2 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-amber-600 dark:text-amber-400">
                <Layers size={16} />
              </div>
            </div>
            <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-3 border-t border-slate-100 dark:border-slate-800/80 pt-2 flex justify-between text-xs">
              <span>لنا: {formatNum(currentSummary.totalPendingOwedToUs)}</span>
              <span>علينا: {formatNum(currentSummary.totalPendingOwedByUs)}</span>
            </div>
          </div>

          {/* 4. Variance Status */}
          <div className={`p-5 rounded-xl border shadow-sm flex flex-col justify-between ${
            currentSummary.difference === 0 
              ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-300' 
              : currentSummary.difference > 0 
                ? 'bg-sky-50/60 dark:bg-sky-950/20 border-sky-200 dark:border-sky-900/60 text-sky-900 dark:text-sky-300' 
                : 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60 text-rose-900 dark:text-rose-300'
          }`}>
            <div className="flex justify-between items-start">
              <div>
                <div className="text-xs font-bold mb-1 opacity-80">الفارق والنتيجة</div>
                <div className="text-2xl font-black font-mono tracking-tight flex items-center gap-1.5" dir="ltr">
                  <span>{currentSummary.difference > 0 ? '+' : ''}{formatNum(currentSummary.difference)}</span>
                  <span className="text-[10px] font-bold">ر.س</span>
                </div>
              </div>
              <span className={`text-xs px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 shadow-xs ${
                currentSummary.difference === 0 
                  ? 'bg-emerald-600 text-white' 
                  : currentSummary.difference > 0 
                    ? 'bg-sky-600 text-white' 
                    : 'bg-rose-600 text-white'
              }`}>
                {currentSummary.difference === 0 ? '🟢 متطابقة' : currentSummary.difference > 0 ? '🔵 زيادة' : '⚠️ عجز صندوق'}
              </span>
            </div>
            <div className="text-[11px] opacity-85 mt-3 border-t border-current/10 pt-2">
              {currentSummary.difference === 0 
                ? 'الرصيد الفعلي متطابق تماماً مع الدفاتر' 
                : currentSummary.difference > 0 
                  ? 'يوجد رصيد زائد غير مثبت بالخزينة' 
                  : 'عجز مالي! يرجى مراجعة وتدقيق المصروفات'}
            </div>
          </div>
        </div>
      )}

      {/* Beautiful Internal Sub-Navigation Tabs */}
      {showDenominations ? (
        <>
          <div className="flex border-b border-slate-200 dark:border-slate-800 gap-1 mt-4">
        <button
          onClick={() => setCashSubTab('calc')}
          className={`px-5 py-3.5 font-bold text-[14px] border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            cashSubTab === 'calc'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
          }`}
        >
          <Coins size={16} />
          <span>🧮 حاسبة الجرد والفئات النقديّة</span>
        </button>
        <button
          onClick={() => setCashSubTab('handover')}
          className={`px-5 py-3.5 font-bold text-[14px] border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            cashSubTab === 'handover'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
          }`}
        >
          <UserCheck size={16} />
          <span>📝 تسليم الوردية ومحاضر الجرد</span>
        </button>
        <button
          onClick={() => setCashSubTab('summary')}
          className={`px-5 py-3.5 font-bold text-[14px] border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            cashSubTab === 'summary'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-t-lg'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
          }`}
        >
          <BarChart3 size={16} />
          <span>📊 هيكل المصروفات والنثرية</span>
        </button>
      </div>

      {/* Cash Sub-Tabs Rendering */}
      {cashSubTab === 'calc' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left: Main Denominations grid (8 columns) */}
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-slate-50 dark:bg-slate-800/80 px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                <Coins className="text-indigo-600 dark:text-indigo-400" size={18} />
                <span>تعداد وتفصيل العملات المعدنية والورقية</span>
              </div>
              <span className="text-[11px] font-bold text-slate-400 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-1 rounded border border-indigo-100 dark:border-indigo-900/50">
                العملة الرسمية: ريال سعودي (SAR)
              </span>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {['500', '200', '100', '50', '20', '10', '5', '1'].map(denom => {
                const count = Number(state.cashDenominations[denom] || 0);
                const subtotal = Number(denom) * count;
                const pct = currentSummary.physicalDenominations > 0 ? (subtotal / currentSummary.physicalDenominations) * 100 : 0;

                const denomColors: Record<string, { bg: string, border: string, text: string, accent: string }> = {
                  '500': { bg: 'bg-amber-500/[0.04] dark:bg-amber-500/[0.02]', border: 'border-amber-200/60 dark:border-amber-950/20', text: 'text-amber-800 dark:text-amber-400', accent: '#f59e0b' },
                  '200': { bg: 'bg-teal-500/[0.04] dark:bg-teal-500/[0.02]', border: 'border-teal-200/60 dark:border-teal-950/20', text: 'text-teal-800 dark:text-teal-400', accent: '#14b8a6' },
                  '100': { bg: 'bg-rose-500/[0.04] dark:bg-rose-500/[0.02]', border: 'border-rose-200/60 dark:border-rose-950/20', text: 'text-rose-800 dark:text-rose-400', accent: '#f43f5e' },
                  '50': { bg: 'bg-emerald-500/[0.04] dark:bg-emerald-500/[0.02]', border: 'border-emerald-200/60 dark:border-emerald-950/20', text: 'text-emerald-800 dark:text-emerald-400', accent: '#10b981' },
                  '20': { bg: 'bg-indigo-500/[0.04] dark:bg-indigo-500/[0.02]', border: 'border-indigo-200/60 dark:border-indigo-950/20', text: 'text-indigo-800 dark:text-indigo-400', accent: '#6366f1' },
                  '10': { bg: 'bg-yellow-700/[0.04] dark:bg-yellow-700/[0.02]', border: 'border-yellow-600/20 dark:border-yellow-950/20', text: 'text-yellow-600 dark:text-yellow-500', accent: '#ca8a04' },
                  '5': { bg: 'bg-purple-500/[0.04] dark:bg-purple-500/[0.02]', border: 'border-purple-200/60 dark:border-purple-950/20', text: 'text-purple-800 dark:text-purple-400', accent: '#a855f7' },
                  '1': { bg: 'bg-slate-500/[0.04] dark:bg-slate-500/[0.02]', border: 'border-slate-200 dark:border-slate-850', text: 'text-slate-700 dark:text-slate-400', accent: '#64748b' },
                };
                const styling = denomColors[denom] || denomColors['1'];

                return (
                  <div 
                    key={denom} 
                    className={`flex flex-col p-4 rounded-xl border ${styling.bg} ${styling.border} hover:border-indigo-400 dark:hover:border-indigo-500/50 hover:shadow-xs transition-all gap-4`}
                  >
                    
                    {/* Denom Info header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: styling.accent }}></span>
                        <span className="text-xs font-bold text-slate-400 dark:text-slate-500">فئة</span>
                        <span className={`text-xl font-black ${styling.text}`}>{denom}</span>
                        <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">ر.س</span>
                      </div>
                      <div className="text-left font-black font-mono text-base text-slate-800 dark:text-slate-100" dir="ltr">
                        {formatNum(subtotal)}
                      </div>
                    </div>

                    {/* Ergonomic Stepper Input */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = Math.max(0, count - 1);
                          setState((prev: any) => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: next } }));
                        }}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-white dark:bg-slate-850 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-750 active:scale-90 transition-all font-bold text-base shadow-2xs select-none cursor-pointer"
                      >
                        -
                      </button>
                      <input 
                        type="number" 
                        value={state.cashDenominations[denom] || ''} 
                        placeholder="0"
                        onChange={(e: any) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setState((prev: any) => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: val } }));
                        }} 
                        className="flex-1 text-center font-black text-lg h-9 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 rounded-lg shadow-inner font-mono outline-none" 
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = count + 1;
                          setState((prev: any) => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: next } }));
                        }}
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 active:scale-90 transition-all font-bold text-base shadow-sm select-none cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    {/* Custom Fast Multiplier Multi-row */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {[-5, 5, 10, 50, 100].map((step) => (
                            <button
                              key={step}
                              type="button"
                              onClick={() => {
                                const next = Math.max(0, count + step);
                                setState((prev: any) => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: next } }));
                              }}
                              className="px-2 py-1 text-[10px] font-bold rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-400 transition-colors cursor-pointer select-none"
                            >
                              {step > 0 ? `+${step}` : step}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setState((prev: any) => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: 0 } }))}
                          className="px-2 py-1 text-[10px] font-extrabold rounded bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-100 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors cursor-pointer select-none"
                        >
                          صفر
                        </button>
                      </div>

                      {/* Visual weighting metrics inside the drawer card */}
                      <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
                        <div className="bg-indigo-500 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }} />
                      </div>
                      <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                        <span>النسبة بالخزينة</span>
                        <span>{pct.toFixed(1)}%</span>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Live recalculator drawer (4 columns) */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            
            {/* Drawer Status & Quick Overview Card */}
            <div className="bg-slate-900 text-white rounded-xl p-5 border border-slate-800 shadow-md">
              <h3 className="font-bold text-sm mb-4 text-indigo-300 flex items-center gap-2 pb-2.5 border-b border-slate-800">
                <Activity size={16} />
                <span>موقف الصندوق اللحظي (جرد مباشر)</span>
              </h3>

              <div className="flex flex-col gap-3.5">
                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>إجمالي العملات الورقية والمعدنية:</span>
                  <span className="font-mono text-white font-bold text-[14px]" dir="ltr">
                    {formatNum(currentSummary.physicalDenominations)} ر.س
                  </span>
                </div>

                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span>الرزم والعُهَد المجمّعة:</span>
                  <span className="font-mono text-white font-bold text-[14px]" dir="ltr">
                    {formatNum(currentSummary.physicalCustomCash)} ر.s
                  </span>
                </div>

                <div className="border-t border-slate-800 pt-3 flex justify-between items-center">
                  <span className="text-xs font-bold text-indigo-200">إجمالي النقدية المحسوبة فعلياً:</span>
                  <span className="font-mono font-black text-xl text-indigo-400 animate-pulse" dir="ltr">
                    {formatNum(currentSummary.physicalCash)} ر.س
                  </span>
                </div>

                <div className="border-t border-slate-800 pt-3.5 flex flex-col gap-2">
                  <div className="text-xs text-slate-400">الفارق بين الدفتري والفعلي:</div>
                  <div className={`p-3 rounded-lg flex items-center justify-between text-xs font-bold ${
                    currentSummary.difference === 0 
                      ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' 
                      : currentSummary.difference > 0 
                        ? 'bg-sky-500/10 border border-sky-500/20 text-sky-400' 
                        : 'bg-rose-500/10 border border-rose-500/20 text-rose-400'
                  }`}>
                    <span>{currentSummary.difference === 0 ? 'مطابقة ممتازة!' : currentSummary.difference > 0 ? 'رصيد زائد بالخزينة' : 'يوجد عجز بالخزينة'}</span>
                    <span className="font-mono" dir="ltr">{currentSummary.difference > 0 ? '+' : ''}{formatNum(currentSummary.difference)} ر.س</span>
                  </div>
                </div>

                {/* Help Alert */}
                <div className="bg-slate-800/60 p-3.5 rounded-lg text-[11px] text-slate-400 border border-slate-800/80 leading-relaxed mt-2">
                  💡 <strong>ملاحظة هامة:</strong> <br />
                  قم بإضافة أي عُهد نقدية أو رزم أموال مسبقة العد من خلال تبويب "تسليم الوردية" بالضغط على "مبالغ نقدية مجمعة" ليتم احتسابها تلقائياً ضمن الكاش الفعلي.
                </div>
              </div>
            </div>

          </div>

        </div>
      )}

      {cashSubTab === 'handover' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Side: Shift details form (5 columns) */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-5">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <UserCheck size={18} className="text-indigo-600 dark:text-indigo-400" />
                <span>توثيق وبيانات محضر تسليم الوردية</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1.5">تُطبع هذه البيانات رسمياً في محاضر الجرد لإثبات المسؤولية والعهدة</p>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">اسم / رقم الوردية</label>
                <input
                  type="text"
                  value={shiftInfo.shiftName}
                  onChange={(e) => setShiftInfo(prev => ({ ...prev, shiftName: e.target.value }))}
                  placeholder="مثال: الوردية الصباحية الأولى"
                  className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">أمين الخزينة المسلّم</label>
                  <input
                    type="text"
                    value={shiftInfo.cashierName}
                    onChange={(e) => setShiftInfo(prev => ({ ...prev, cashierName: e.target.value }))}
                    placeholder="اسم الموظف المسلّم"
                    className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">المستلّم / المشرف</label>
                  <input
                    type="text"
                    value={shiftInfo.receiverName}
                    onChange={(e) => setShiftInfo(prev => ({ ...prev, receiverName: e.target.value }))}
                    placeholder="اسم المستلم أو المشرف المسؤول"
                    className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">ملاحظات الجرد وتفسير الفوارق (إن وجدت)</label>
                <textarea
                  rows={4}
                  value={shiftInfo.varianceNotes}
                  onChange={(e) => setShiftInfo(prev => ({ ...prev, varianceNotes: e.target.value }))}
                  placeholder="تفسير لوجود عجز أو فائض، أو أي توصيات للمشرف المالي..."
                  className="w-full text-xs font-semibold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* Right Side: Custom Cash Bundles (7 columns) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
              {renderTable('مبالغ نقدية مجمعة (رزم / عُهَد معدودة مسبقاً)', 'customCashAmounts', Layers, 'indigo')}
            </div>
          </div>

        </div>
      )}

      {cashSubTab === 'summary' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left: Detailed Financial statement for Cashier (6 columns) */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <Receipt size={18} className="text-indigo-600 dark:text-indigo-400" />
                <span>كشف حساب النقدية اليومي المفصّل</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1.5">مراجعة لحركة الوارد والمنصرف المؤثرة على رصيد الخزينة المتوقع</p>
            </div>

            <div className="flex flex-col gap-3 font-medium text-xs text-slate-700 dark:text-slate-300">
              <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                <span>الرصيد الافتتاحي (بداية اليوم):</span>
                <span className="font-mono font-bold" dir="ltr">{formatNum(currentSummary.openingCash)} ر.س</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.01] rounded-lg text-emerald-800 dark:text-emerald-400">
                <span>إجمالي الإيرادات والوارد المالي (+):</span>
                <span className="font-mono font-bold" dir="ltr">+{formatNum(currentSummary.totalCashIn)} ر.س</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-rose-500/[0.03] dark:bg-rose-500/[0.01] rounded-lg text-rose-800 dark:text-rose-400">
                <span>إجمالي المصاريف والمدفوعات والشبكة (-):</span>
                <span className="font-mono font-bold" dir="ltr">-{formatNum(currentSummary.totalCashOut)} ر.س</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-indigo-50 dark:bg-indigo-950/20 rounded-lg border border-indigo-100 dark:border-indigo-900/40 text-indigo-900 dark:text-indigo-300 font-bold">
                <span>الرصيد الدفتري المتوقع:</span>
                <span className="font-mono" dir="ltr">{formatNum(currentSummary.expectedCash)} ر.س</span>
              </div>

              <div className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                <span>الرصيد الفعلي المتوفر (الجرد):</span>
                <span className="font-mono font-bold" dir="ltr">{formatNum(currentSummary.actualCash)} ر.س</span>
              </div>

              <div className={`flex justify-between items-center p-4 rounded-lg font-black text-sm ${
                currentSummary.difference === 0 
                  ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-400' 
                  : currentSummary.difference > 0 
                    ? 'bg-sky-500/10 border border-sky-500/20 text-sky-800 dark:text-sky-400' 
                    : 'bg-rose-500/10 border border-rose-500/20 text-rose-850 dark:text-rose-400'
              }`}>
                <span>نتيجة مطابقة الصندوق:</span>
                <span className="font-mono" dir="ltr">
                  {currentSummary.difference > 0 ? '+' : ''}{formatNum(currentSummary.difference)} ر.س
                </span>
              </div>
            </div>
          </div>

          {/* Right: Expenses Breakdown Visualizer (6 columns) */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            {(state.expenses || []).length > 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <TrendingUp size={18} className="text-rose-500" />
                  <span>توزيع المصروفات والعهدة النثرية لليوم</span>
                </h3>
                <div className="flex flex-col gap-3">
                  {Object.entries(
                    (state.expenses || []).reduce((acc: any, item: any) => {
                      const cat = item.name || 'مصروف عام';
                      acc[cat] = (acc[cat] || 0) + (Number(item.amount) || 0);
                      return acc;
                    }, {})
                  ).map(([category, amount]: [string, any]) => {
                    const pct = currentSummary.totalExpenses > 0 ? (amount / currentSummary.totalExpenses) * 100 : 0;
                    return (
                      <div key={category} className="bg-slate-50 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 hover:shadow-2xs transition-all">
                        <div className="flex justify-between items-center text-xs font-bold mb-2">
                          <span className="text-slate-700 dark:text-slate-300">{category}</span>
                          <span className="text-rose-600 dark:text-rose-400 font-mono" dir="ltr">{formatNum(amount)} ر.س</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-755 h-2 rounded-full overflow-hidden">
                          <div className="bg-rose-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                        <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-1.5" dir="ltr">
                          <span>{pct.toFixed(1)}% من المصاريف</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-xl p-8 border border-slate-200 dark:border-slate-800 shadow-sm text-center flex flex-col items-center justify-center gap-3">
                <div className="bg-slate-100 dark:bg-slate-800/80 p-4 rounded-full text-slate-400">
                  <TrendingUp size={32} />
                </div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">لا توجد مصروفات لليوم</h4>
                <p className="text-xs text-slate-400 max-w-xs leading-relaxed">عند تسجيل بند مصروفات، سيظهر تفصيلها البياني هنا.</p>
              </div>
            )}
          </div>

        </div>
      )}
        </>
      ) : (
        /* Simplified single view showing only Bundles/Bags & Shift handover form */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start mt-4">
          {/* Left Side: Shift details form (5 columns) */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col gap-5">
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <UserCheck size={18} className="text-indigo-600 dark:text-indigo-400" />
                <span>توثيق وبيانات محضر تسليم الوردية</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1.5">تُطبع هذه البيانات رسمياً في محاضر الجرد لإثبات المسؤولية والعهدة</p>
            </div>

            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">اسم / رقم الوردية</label>
                <input
                  type="text"
                  value={shiftInfo.shiftName}
                  onChange={(e) => setShiftInfo(prev => ({ ...prev, shiftName: e.target.value }))}
                  placeholder="مثال: الوردية الصباحية الأولى"
                  className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">أمين الخزينة المسلّم</label>
                  <input
                    type="text"
                    value={shiftInfo.cashierName}
                    onChange={(e) => setShiftInfo(prev => ({ ...prev, cashierName: e.target.value }))}
                    placeholder="اسم الموظف المسلّم"
                    className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">المستلّم / المشرف</label>
                  <input
                    type="text"
                    value={shiftInfo.receiverName}
                    onChange={(e) => setShiftInfo(prev => ({ ...prev, receiverName: e.target.value }))}
                    placeholder="اسم المستلم أو المشرف المسؤول"
                    className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">ملاحظات الجرد وتفسير الفوارق (إن وجدت)</label>
                <textarea
                  rows={4}
                  value={shiftInfo.varianceNotes}
                  onChange={(e) => setShiftInfo(prev => ({ ...prev, varianceNotes: e.target.value }))}
                  placeholder="تفسير لوجود عجز أو فائض، أو أي توصيات للمشرف المالي..."
                  className="w-full text-xs font-semibold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* Right Side: Custom Cash Bundles (7 columns) */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
              {renderTable('مبالغ نقدية مجمعة (رزم / عُهَد معدودة مسبقاً)', 'customCashAmounts', Layers, 'indigo')}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
