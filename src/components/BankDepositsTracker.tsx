import React, { useState } from 'react';
import { Building2, Plus, CheckCircle2, Clock, Paperclip, Filter, Trash2, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { AttachmentUploader } from './AttachmentUploader';

export interface BankDepositItem {
  id: string;
  name: string;
  amount: number;
  bankName?: string;
  status?: 'pending' | 'confirmed';
  referenceNo?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt?: number;
  confirmedBy?: string;
  confirmedAt?: number;
}

interface BankDepositsTrackerProps {
  cashDeposits: BankDepositItem[];
  onAddDeposit: (item: Omit<BankDepositItem, 'id'>) => void;
  onUpdateDeposit: (id: string, updates: Partial<BankDepositItem>) => void;
  onDeleteDeposit: (id: string) => void;
  formatNum: (n: number) => string;
  isAdminOrManager?: boolean;
}

export const BankDepositsTracker: React.FC<BankDepositsTrackerProps> = ({
  cashDeposits,
  onAddDeposit,
  onUpdateDeposit,
  onDeleteDeposit,
  formatNum,
  isAdminOrManager = true
}) => {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('مصرف الراجحي');
  const [referenceNo, setReferenceNo] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'confirmed'>('all');

  const bankOptions = [
    'مصرف الراجحي',
    'البنك الأهلي السعودي (SNB)',
    'بنك الرياض',
    'البنك العربي (ANB)',
    'مصرف الإنماء',
    'الخزينة المركزية (Vault)',
    'بنك البلاد'
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!name.trim() || isNaN(numAmount) || numAmount <= 0) return;

    onAddDeposit({
      name: name.trim(),
      amount: numAmount,
      bankName,
      status: 'pending',
      referenceNo: referenceNo.trim() || undefined,
      attachmentUrl: attachmentUrl || undefined,
      attachmentName: attachmentName || undefined,
      createdAt: Date.now()
    });

    setName('');
    setAmount('');
    setReferenceNo('');
    setAttachmentUrl('');
    setAttachmentName('');
  };

  const filteredDeposits = cashDeposits.filter(item => {
    if (statusFilter === 'pending') return item.status === 'pending';
    if (statusFilter === 'confirmed') return item.status === 'confirmed';
    return true;
  });

  const totalDeposits = cashDeposits.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalConfirmed = cashDeposits.filter(i => i.status === 'confirmed').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalPending = cashDeposits.filter(i => i.status === 'pending').reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="text-emerald-600 dark:text-emerald-400" size={22} />
            <span>إيداعات البنك والخزينة المركزية (Vault & Bank Deposits)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            تسجيل وتأكيد المبالغ المسحوبة من كاش الخزينة وإيداعها في الحسابات البنكية أو الخزينة الرئيسية.
          </p>
        </div>

        {/* Summary Badges */}
        <div className="flex items-center gap-3">
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 px-3 py-1.5 rounded-lg text-right">
            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">المؤكدة سحابياً</div>
            <div className="font-mono text-sm font-black text-emerald-700 dark:text-emerald-300" dir="ltr">{formatNum(totalConfirmed)} ر.س</div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-3 py-1.5 rounded-lg text-right">
            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">قيد الإيداع</div>
            <div className="font-mono text-sm font-black text-amber-700 dark:text-amber-300" dir="ltr">{formatNum(totalPending)} ر.س</div>
          </div>
        </div>
      </div>

      {/* Add New Deposit Form */}
      <form onSubmit={handleSubmit} className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-4">
        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
          <Plus size={16} className="text-emerald-500" />
          <span>إضافة إيداع جديد إلى حساب بنكي / خزينة</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">بيان الإيداع / الوصف</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: إيداع مبيعات الوردية الأولى"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">المبلغ المودع (ر.س)</label>
            <input
              type="number"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold font-mono outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">البنك / الخزينة المستهدفة</label>
            <select
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {bankOptions.map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 mb-1">رقم الإيصال / المرجع (اختياري)</label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="مثال: REF-98314"
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          <AttachmentUploader
            attachmentUrl={attachmentUrl}
            attachmentName={attachmentName}
            onUpload={(url, filename) => {
              setAttachmentUrl(url);
              setAttachmentName(filename);
            }}
            onRemove={() => {
              setAttachmentUrl('');
              setAttachmentName('');
            }}
          />

          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-all shadow-sm"
          >
            <ArrowUpRight size={15} />
            <span>تسجيل عملية الإيداع</span>
          </button>
        </div>
      </form>

      {/* Deposits List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
            سجل الإيداعات والتحويلات ({filteredDeposits.length})
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded font-bold transition-colors ${statusFilter === 'all' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'}`}
            >
              الكل ({cashDeposits.length})
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-2.5 py-1 rounded font-bold transition-colors ${statusFilter === 'pending' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500'}`}
            >
              قيد الإيداع
            </button>
            <button
              onClick={() => setStatusFilter('confirmed')}
              className={`px-2.5 py-1 rounded font-bold transition-colors ${statusFilter === 'confirmed' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500'}`}
            >
              تم التأكيد
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-right">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <th className="p-3 font-bold">البيان / الوصف</th>
                <th className="p-3 font-bold">المصرف / الخزينة</th>
                <th className="p-3 font-bold">رقم المرجع</th>
                <th className="p-3 font-bold">المبلغ</th>
                <th className="p-3 font-bold">الإيصال</th>
                <th className="p-3 font-bold">الحالة</th>
                <th className="p-3 font-bold text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDeposits.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center p-8 text-slate-400 font-bold">
                    لا توجد عمليات إيداع مسجلة تحت هذا التصنيف
                  </td>
                </tr>
              ) : (
                filteredDeposits.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{item.name}</td>
                    <td className="p-3 font-medium text-slate-600 dark:text-slate-400">{item.bankName || 'مصرف الراجحي'}</td>
                    <td className="p-3 font-mono text-slate-500">{item.referenceNo || '-'}</td>
                    <td className="p-3 font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm" dir="ltr">
                      {formatNum(item.amount)} ر.س
                    </td>
                    <td className="p-3">
                      <AttachmentUploader
                        attachmentUrl={item.attachmentUrl}
                        attachmentName={item.attachmentName}
                        onUpload={(url, filename) => onUpdateDeposit(item.id, { attachmentUrl: url, attachmentName: filename })}
                        onRemove={() => onUpdateDeposit(item.id, { attachmentUrl: undefined, attachmentName: undefined })}
                        readOnly={!isAdminOrManager}
                      />
                    </td>
                    <td className="p-3">
                      {item.status === 'confirmed' ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2.5 py-1 rounded-full text-[11px] font-bold">
                          <CheckCircle2 size={13} /> تم التأكيد
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800 px-2.5 py-1 rounded-full text-[11px] font-bold">
                          <Clock size={13} /> قيد الإيداع
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {isAdminOrManager && (
                          <button
                            onClick={() => onUpdateDeposit(item.id, {
                              status: item.status === 'confirmed' ? 'pending' : 'confirmed',
                              confirmedAt: item.status === 'pending' ? Date.now() : undefined
                            })}
                            className={`px-2.5 py-1 rounded text-[11px] font-bold transition-all ${
                              item.status === 'confirmed'
                                ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
                            }`}
                          >
                            {item.status === 'confirmed' ? 'إلغاء التأكيد' : 'تأكيد الإيداع'}
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteDeposit(item.id)}
                          className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                          title="حذف الإيداع"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
