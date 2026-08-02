import React, { useState } from 'react';
import { Clock, UserCheck, Wallet, FileText, Printer, CheckCircle2, AlertTriangle, X } from 'lucide-react';

interface ShiftManagementModalProps {
  show: boolean;
  onClose: () => void;
  openingCash: number;
  onUpdateOpeningCash: (val: number) => void;
  shiftInfo: {
    shiftName: string;
    cashierName: string;
    receiverName: string;
    varianceNotes: string;
  };
  onUpdateShiftInfo: (info: any) => void;
  onExecuteHandover: () => void;
  expectedCash: number;
  physicalCash: number;
  difference: number;
  formatNum: (n: number) => string;
}

export const ShiftManagementModal: React.FC<ShiftManagementModalProps> = ({
  show,
  onClose,
  openingCash,
  onUpdateOpeningCash,
  shiftInfo,
  onUpdateShiftInfo,
  onExecuteHandover,
  expectedCash,
  physicalCash,
  difference,
  formatNum
}) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" dir="rtl">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 overflow-hidden">
        <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2 font-black text-lg text-slate-900 dark:text-white">
            <Clock className="text-indigo-600 dark:text-indigo-400" size={22} />
            <span>إدارة الورديات ومحضر تسليم الخزينة (Shift Handover)</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800">
            <X size={20} />
          </button>
        </div>

        {/* Opening Cash Input */}
        <div className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 p-4 rounded-xl space-y-2">
          <label className="block text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
            <Wallet size={16} />
            <span>عهدة / رصيد بداية الوردية (Opening Cash)</span>
          </label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              step="any"
              value={openingCash || ''}
              onChange={(e) => onUpdateOpeningCash(Number(e.target.value) || 0)}
              placeholder="0.00"
              className="flex-1 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 px-3 py-2 rounded-lg text-base font-black font-mono outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">ريال سعودي</span>
          </div>
          <p className="text-[11px] text-indigo-600 dark:text-indigo-300/80">
            المبلغ النقدي المتبقي في الخزينة كعهدة افتتاحية لتيسير المعاملات اليومية.
          </p>
        </div>

        {/* Handover Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">اسم / نوع الوردية</label>
            <input
              type="text"
              value={shiftInfo.shiftName}
              onChange={(e) => onUpdateShiftInfo({ ...shiftInfo, shiftName: e.target.value })}
              placeholder="مثال: الوردية الصباحية"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">اسم أمين الخزينة (المسلّم)</label>
            <input
              type="text"
              value={shiftInfo.cashierName}
              onChange={(e) => onUpdateShiftInfo({ ...shiftInfo, cashierName: e.target.value })}
              placeholder="مثال: أحمد محمود"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">اسم المستلّم / المشرف</label>
            <input
              type="text"
              value={shiftInfo.receiverName}
              onChange={(e) => onUpdateShiftInfo({ ...shiftInfo, receiverName: e.target.value })}
              placeholder="مثال: خالد رزق"
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">ملاحظات التصفية والعجز</label>
            <input
              type="text"
              value={shiftInfo.varianceNotes}
              onChange={(e) => onUpdateShiftInfo({ ...shiftInfo, varianceNotes: e.target.value })}
              placeholder="أسباب أي فروقات إن وجدت..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
            />
          </div>
        </div>

        {/* Live Calculation Cards */}
        <div className="grid grid-cols-3 gap-3 text-center pt-2">
          <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-xl">
            <div className="text-[11px] text-slate-500 font-bold">المتوقع دفترياً</div>
            <div className="font-mono font-black text-sm text-indigo-600 dark:text-indigo-400" dir="ltr">{formatNum(expectedCash)}</div>
          </div>
          <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-xl">
            <div className="text-[11px] text-slate-500 font-bold">الجرد الفعلي</div>
            <div className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400" dir="ltr">{formatNum(physicalCash)}</div>
          </div>
          <div className={`p-3 rounded-xl ${difference === 0 ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800' : 'bg-rose-100 dark:bg-rose-950/40 text-rose-800'}`}>
            <div className="text-[11px] font-bold">الفارق</div>
            <div className="font-mono font-black text-sm" dir="ltr">{difference > 0 ? `+${formatNum(difference)}` : formatNum(difference)}</div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            إلغاء
          </button>
          <button
            onClick={() => {
              onExecuteHandover();
              onClose();
            }}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-sm transition-all"
          >
            <CheckCircle2 size={16} />
            <span>تأكيد وإغلاق الوردية وحفظ المحضر</span>
          </button>
        </div>
      </div>
    </div>
  );
};
