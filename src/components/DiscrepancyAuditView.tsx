import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, AlertTriangle, ShieldAlert, Printer, Sliders, DollarSign, Layers } from 'lucide-react';

interface POSItem {
  id: string;
  name: string;
  sales: number;
  returns: number;
  networks: number[];
  physicalCash?: number;
}

interface DiscrepancyAuditViewProps {
  posData: POSItem[];
  expectedCash: number;
  physicalCash: number;
  difference: number;
  openingCash?: number;
  previousBalance: number;
  maxVarianceThreshold?: number;
  onUpdateThreshold?: (val: number) => void;
  onPrintAudit?: (format: 'a4' | 'thermal') => void;
  formatNum: (n: number) => string;
}

export const DiscrepancyAuditView: React.FC<DiscrepancyAuditViewProps> = ({
  posData,
  expectedCash,
  physicalCash,
  difference,
  openingCash = 0,
  previousBalance,
  maxVarianceThreshold = 50,
  onUpdateThreshold,
  onPrintAudit,
  formatNum
}) => {
  const [thresholdInput, setThresholdInput] = useState(maxVarianceThreshold.toString());

  const isOverallAlert = Math.abs(difference) > maxVarianceThreshold;

  // Compute per-POS discrepancies
  const posAudits = posData.map(pos => {
    const net = (pos.sales || 0) - (pos.returns || 0);
    const netNetwork = (pos.networks || []).reduce((a, b) => a + Number(b || 0), 0);
    const posExpected = net - netNetwork;
    const posPhysical = pos.physicalCash !== undefined ? pos.physicalCash : 0;
    const posDiff = posPhysical - posExpected;
    const posHasAlert = Math.abs(posDiff) > maxVarianceThreshold;
    return {
      ...pos,
      posExpected,
      posPhysical,
      posDiff,
      posHasAlert
    };
  });

  const totalPosDiffs = posAudits.reduce((acc, curr) => acc + curr.posDiff, 0);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6" dir="rtl">
      {/* Prominent Thermal & A4 Print Banner */}
      {onPrintAudit && (
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 rounded-2xl border border-indigo-500/30 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0 text-indigo-300">
              <Printer size={26} />
            </div>
            <div>
              <h3 className="text-base font-black text-white flex items-center gap-2">
                🖨️ مركز إخراج وطباعة التقارير السريعة للمحلات والمتاجر
              </h3>
              <p className="text-xs text-indigo-200/80 mt-0.5">
                طباعة فورية بضغطة واحدة متوافقة مع كافة طابعات الكاشير الحرارية (80mm) والطباعة المكتبيّة A4.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
            <button
              onClick={() => onPrintAudit('thermal')}
              className="flex-1 md:flex-none bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white px-5 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 hover:scale-105 active:scale-95 transition-all cursor-pointer ring-2 ring-emerald-400/30"
            >
              <Printer size={18} />
              <span>🖨️ إيصال حراري (Thermal 80mm)</span>
            </button>
            <button
              onClick={() => onPrintAudit('a4')}
              className="flex-1 md:flex-none bg-slate-800 hover:bg-slate-700 text-white px-4 py-3 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 border border-slate-600/50 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              <Printer size={18} />
              <span>📄 تقرير كامل A4</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="text-rose-500" size={22} />
            <span>تقرير مطابقة العجز والزيادة والتنبيهات الذكية (Discrepancy & Audit Alerts)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            كشف الفروقات ومقارنة الكاش الدفتري مقابل الجرد الفعلي لكافة نقاط البيع والخزينة الرئيسية.
          </p>
        </div>

        {/* Threshold setting */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
            <Sliders size={16} className="text-slate-400" />
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">حد التنبيه للمخاطر (ر.س):</span>
            <input
              type="number"
              value={thresholdInput}
              onChange={(e) => {
                setThresholdInput(e.target.value);
                if (onUpdateThreshold) onUpdateThreshold(Number(e.target.value) || 0);
              }}
              className="w-16 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2 py-1 rounded-lg text-xs font-bold text-center font-mono outline-none"
            />
          </div>
        </div>
      </div>

      {/* Zero Invoices Financial Explanatory Note if applicable */}
      {(posData.length === 0 || posData.every(p => (p.sales || 0) === 0)) && (expectedCash > 0 || Math.abs(difference) > 0) && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 p-4 rounded-xl flex items-start gap-3 text-blue-900 dark:text-blue-200">
          <AlertCircle className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" size={22} />
          <div className="text-xs space-y-1">
            <div className="font-bold text-sm">💡 شرح مالي تلقائي للنظام (0 فاتورة بيع اليوم):</div>
            <p className="leading-relaxed">
              الفارق المالي الحالي ({formatNum(difference)} ر.س) يظهر نظراً لأن عدد الفواتير المسجلة اليوم هو <strong>(0 فاتورة)</strong>، في حين توجد عهدة متوقعة أو رصيد مرحل ({formatNum(expectedCash)} ر.س). هذا أمر طبيعي قبل تسجيل فواتير اليوم أو إدخال الكاش الفعلي في الخزينة.
            </p>
          </div>
        </div>
      )}

      {/* Smart Threshold Alert Banner if overall or pos diff exceeds threshold */}
      {isOverallAlert && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 p-4 rounded-xl flex items-start gap-3 text-rose-800 dark:text-rose-200 animate-pulse">
          <AlertTriangle className="text-rose-600 shrink-0 mt-0.5" size={24} />
          <div className="space-y-1">
            <div className="font-black text-sm">⚠️ تنبيه إداري عاجل: الفارق المالي تجاوز الحد المسموح بها ({maxVarianceThreshold} ر.س)!</div>
            <div className="text-xs font-bold leading-relaxed">
              الفارق الإجمالي للوردية الحالية يبلغ <span className="font-mono text-sm underline" dir="ltr">{formatNum(difference)} ر.س</span>.
              يرجى إعادة مراجعة تفنيد الفئات ونقاط البيع وإشعار المشرف المباشر فوراً.
            </div>
          </div>
        </div>
      )}

      {!isOverallAlert && difference === 0 && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 p-4 rounded-xl flex items-center gap-3 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="text-emerald-600 shrink-0" size={22} />
          <div className="text-xs font-bold">
            ✅ ممتاز! الخزينة ونقاط البيع مطابقة تماماً، لا يوجد أي عجز أو زيادة.
          </div>
        </div>
      )}

      {/* Main Treasury Audit Summary Bento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-bold text-slate-500 mb-1">عهدة بداية الوردية</div>
          <div className="font-mono text-xl font-black text-slate-800 dark:text-slate-100" dir="ltr">{formatNum(openingCash)} ر.س</div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-bold text-slate-500 mb-1">الرصيد الدفتري المتوقع</div>
          <div className="font-mono text-xl font-black text-indigo-600 dark:text-indigo-400" dir="ltr">{formatNum(expectedCash)} ر.س</div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-bold text-slate-500 mb-1">الجرد الفعلي الموجود بالدرج</div>
          <div className="font-mono text-xl font-black text-emerald-600 dark:text-emerald-400" dir="ltr">{formatNum(physicalCash)} ر.س</div>
        </div>

        <div className={`p-4 rounded-xl border-2 ${difference === 0 ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800' : isOverallAlert ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-400' : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300'}`}>
          <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">صافي الفارق (عجز / زيادة)</div>
          <div className={`font-mono text-xl font-black ${difference === 0 ? 'text-emerald-700 dark:text-emerald-300' : difference > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-rose-600 dark:text-rose-400'}`} dir="ltr">
            {difference > 0 ? `+${formatNum(difference)}` : formatNum(difference)} ر.س
          </div>
        </div>
      </div>

      {/* POS Discrepancy Breakdown Table */}
      <div className="space-y-3 pt-2">
        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <Layers size={18} className="text-indigo-500" />
          <span>مطابقة نقاط البيع الفردية (POS Audit Breakdown)</span>
        </h3>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="p-3 font-bold">اسم نقطة البيع</th>
                <th className="p-3 font-bold">المبيعات</th>
                <th className="p-3 font-bold">المرتجعات</th>
                <th className="p-3 font-bold">الشبكات</th>
                <th className="p-3 font-bold">الكاش الدفتري</th>
                <th className="p-3 font-bold">الكاش الفعلي</th>
                <th className="p-3 font-bold">الفارق</th>
                <th className="p-3 font-bold text-center">التنبيه Smart Alert</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {posAudits.map(pos => (
                <tr key={pos.id} className={`transition-colors ${pos.posHasAlert ? 'bg-rose-50/50 dark:bg-rose-950/20' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'}`}>
                  <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{pos.name}</td>
                  <td className="p-3 font-mono" dir="ltr">{formatNum(pos.sales)}</td>
                  <td className="p-3 font-mono text-rose-500" dir="ltr">{formatNum(pos.returns)}</td>
                  <td className="p-3 font-mono text-slate-500" dir="ltr">
                    {formatNum((pos.networks || []).reduce((a, b) => a + Number(b || 0), 0))}
                  </td>
                  <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400" dir="ltr">{formatNum(pos.posExpected)}</td>
                  <td className="p-3 font-mono font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">{formatNum(pos.posPhysical)}</td>
                  <td className={`p-3 font-mono font-black ${pos.posDiff === 0 ? 'text-slate-400' : pos.posDiff > 0 ? 'text-blue-600' : 'text-rose-600'}`} dir="ltr">
                    {pos.posDiff > 0 ? `+${formatNum(pos.posDiff)}` : formatNum(pos.posDiff)}
                  </td>
                  <td className="p-3 text-center">
                    {pos.posHasAlert ? (
                      <span className="inline-flex items-center gap-1 bg-rose-100 text-rose-700 border border-rose-300 px-2 py-0.5 rounded text-[10px] font-bold">
                        <AlertTriangle size={12} /> تجاوز الحد ({maxVarianceThreshold})
                      </span>
                    ) : pos.posDiff === 0 ? (
                      <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded text-[10px] font-bold">
                        <CheckCircle2 size={12} /> مطابق
                      </span>
                    ) : (
                      <span className="text-slate-400 font-bold text-[10px]">ضمن الحد</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
