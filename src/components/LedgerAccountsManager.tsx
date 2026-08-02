import React, { useState } from 'react';
import { User, UserCheck, Plus, Trash2, Printer, FileText, ArrowDownLeft, ArrowUpRight, Search, Paperclip } from 'lucide-react';
import { AttachmentUploader } from './AttachmentUploader';

export interface LedgerEntry {
  id: string;
  date: string;
  description: string;
  debit: number;  // مدين (طُلب منا / لنا)
  credit: number; // دائن (دفعت / علينا)
  attachmentUrl?: string;
  attachmentName?: string;
}

export interface LedgerAccount {
  id: string;
  name: string;
  type: 'customer' | 'supplier';
  phone?: string;
  notes?: string;
  entries: LedgerEntry[];
}

interface LedgerAccountsManagerProps {
  accounts: LedgerAccount[];
  onAddAccount: (acc: Omit<LedgerAccount, 'id' | 'entries'>) => void;
  onAddEntry: (accountId: string, entry: Omit<LedgerEntry, 'id'>) => void;
  onDeleteEntry: (accountId: string, entryId: string) => void;
  onDeleteAccount: (accountId: string) => void;
  formatNum: (n: number) => string;
}

export const LedgerAccountsManager: React.FC<LedgerAccountsManagerProps> = ({
  accounts,
  onAddAccount,
  onAddEntry,
  onDeleteEntry,
  onDeleteAccount,
  formatNum
}) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(accounts[0]?.id || null);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);

  // New Account form state
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<'customer' | 'supplier'>('customer');
  const [accPhone, setAccPhone] = useState('');
  const [accNotes, setAccNotes] = useState('');

  // New Entry form state
  const [entryDesc, setEntryDesc] = useState('');
  const [entryAmount, setEntryAmount] = useState('');
  const [entryDirection, setEntryDirection] = useState<'debit' | 'credit'>('debit');
  const [entryAttachmentUrl, setEntryAttachmentUrl] = useState('');
  const [entryAttachmentName, setEntryAttachmentName] = useState('');

  const [searchQuery, setSearchQuery] = useState('');

  const selectedAccount = accounts.find(a => a.id === selectedAccountId);

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    onAddAccount({
      name: accName.trim(),
      type: accType,
      phone: accPhone.trim() || undefined,
      notes: accNotes.trim() || undefined
    });
    setAccName('');
    setAccPhone('');
    setAccNotes('');
    setShowAddAccountModal(false);
  };

  const handleCreateEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccountId || !entryDesc.trim() || !entryAmount) return;
    const amountNum = Number(entryAmount);
    if (isNaN(amountNum) || amountNum <= 0) return;

    onAddEntry(selectedAccountId, {
      date: new Date().toLocaleDateString('en-GB'),
      description: entryDesc.trim(),
      debit: entryDirection === 'debit' ? amountNum : 0,
      credit: entryDirection === 'credit' ? amountNum : 0,
      attachmentUrl: entryAttachmentUrl || undefined,
      attachmentName: entryAttachmentName || undefined
    });

    setEntryDesc('');
    setEntryAmount('');
    setEntryAttachmentUrl('');
    setEntryAttachmentName('');
  };

  const calculateBalance = (entries: LedgerEntry[]) => {
    return (entries || []).reduce((acc, curr) => acc + (curr.debit || 0) - (curr.credit || 0), 0);
  };

  const filteredAccounts = accounts.filter(a => a.name.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck className="text-indigo-600 dark:text-indigo-400" size={22} />
            <span>كشف حساب العملاء والموردين وإدارة الآجل (Accounts Ledger)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            متابعة ذمم العملاء والديون والموردين وإدارة حركة المدين والدائن مع الإيصالات.
          </p>
        </div>

        <button
          onClick={() => setShowAddAccountModal(true)}
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-all shadow-sm"
        >
          <Plus size={16} />
          <span>إضافة حساب عميل / مورد جديد</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Accounts List */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 text-slate-400" size={16} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث في الحسابات..."
              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pr-9 pl-3 py-2 rounded-lg text-xs font-bold outline-none"
            />
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {filteredAccounts.length === 0 ? (
              <div className="text-center p-6 text-slate-400 text-xs font-bold">
                لا يوجد حسابات مضافة حتى الآن
              </div>
            ) : (
              filteredAccounts.map(acc => {
                const bal = calculateBalance(acc.entries || []);
                const isSelected = acc.id === selectedAccountId;
                return (
                  <div
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-800 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${acc.type === 'customer' ? 'bg-indigo-500' : 'bg-emerald-500'}`} />
                        <span className="font-bold text-xs text-slate-800 dark:text-slate-200">{acc.name}</span>
                        <span className="text-[10px] text-slate-400">({acc.type === 'customer' ? 'عميل' : 'مورد'})</span>
                      </div>
                      {acc.phone && <div className="text-[10px] text-slate-400 mt-1 font-mono">{acc.phone}</div>}
                    </div>

                    <div className="text-left font-mono text-xs font-black">
                      <div className={bal > 0 ? 'text-rose-600' : bal < 0 ? 'text-emerald-600' : 'text-slate-400'}>
                        {formatNum(Math.abs(bal))} ر.س
                      </div>
                      <div className="text-[9px] text-slate-400 font-sans">
                        {bal > 0 ? 'مستحق لنا' : bal < 0 ? 'مستحق له' : 'خالي من الديون'}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Statement & Ledger Table */}
        <div className="md:col-span-2 space-y-4">
          {selectedAccount ? (
            <div className="space-y-4">
              {/* Account Header Banner */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <User size={18} className="text-indigo-600" />
                    <span>كشف حساب: {selectedAccount.name}</span>
                  </h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    النوع: {selectedAccount.type === 'customer' ? 'عميل آجل' : 'مورد / شركة'} {selectedAccount.phone && `| هاتف: ${selectedAccount.phone}`}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-left">
                    <div className="text-[10px] text-slate-400 font-bold">الرصيد الحالي</div>
                    <div className="font-mono text-sm font-black text-indigo-600 dark:text-indigo-400" dir="ltr">
                      {formatNum(calculateBalance(selectedAccount.entries || []))} ر.س
                    </div>
                  </div>

                  <button
                    onClick={() => onDeleteAccount(selectedAccount.id)}
                    className="p-2 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                    title="حذف الحساب بالكامل"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Add Entry Form */}
              <form onSubmit={handleCreateEntry} className="bg-slate-50 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-300">تسجيل حركة جديدة بالرصيد</div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <input
                      type="text"
                      value={entryDesc}
                      onChange={(e) => setEntryDesc(e.target.value)}
                      placeholder="بيان الحركة / الفاتورة..."
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold outline-none"
                      required
                    />
                  </div>

                  <div>
                    <input
                      type="number"
                      step="any"
                      value={entryAmount}
                      onChange={(e) => setEntryAmount(e.target.value)}
                      placeholder="المبلغ (ر.س)..."
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold font-mono outline-none"
                      required
                    />
                  </div>

                  <div>
                    <select
                      value={entryDirection}
                      onChange={(e) => setEntryDirection(e.target.value as any)}
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-3 py-1.5 rounded-lg text-xs font-bold outline-none"
                    >
                      <option value="debit">مدين (+) إضافة دين / بضاعة</option>
                      <option value="credit">دائن (-) سداد / دفعة نقدية</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <AttachmentUploader
                    attachmentUrl={entryAttachmentUrl}
                    attachmentName={entryAttachmentName}
                    onUpload={(url, filename) => {
                      setEntryAttachmentUrl(url);
                      setEntryAttachmentName(filename);
                    }}
                    onRemove={() => {
                      setEntryAttachmentUrl('');
                      setEntryAttachmentName('');
                    }}
                  />

                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-all shadow-sm"
                  >
                    إضافة إلى كشف الحساب
                  </button>
                </div>
              </form>

              {/* Entries Table */}
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <th className="p-2.5 font-bold">التاريخ</th>
                      <th className="p-2.5 font-bold">بيان الحركة</th>
                      <th className="p-2.5 font-bold text-rose-600">مدين (+)</th>
                      <th className="p-2.5 font-bold text-emerald-600">دائن (-)</th>
                      <th className="p-2.5 font-bold">المرفق</th>
                      <th className="p-2.5 font-bold text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(selectedAccount.entries || []).length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center p-6 text-slate-400 font-bold">
                          لا توجد حركات مسجلة في هذا الحساب
                        </td>
                      </tr>
                    ) : (
                      selectedAccount.entries.map(entry => (
                        <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                          <td className="p-2.5 font-mono text-slate-500">{entry.date}</td>
                          <td className="p-2.5 font-bold text-slate-800 dark:text-slate-200">{entry.description}</td>
                          <td className="p-2.5 font-mono font-bold text-rose-600" dir="ltr">
                            {entry.debit > 0 ? formatNum(entry.debit) : '-'}
                          </td>
                          <td className="p-2.5 font-mono font-bold text-emerald-600" dir="ltr">
                            {entry.credit > 0 ? formatNum(entry.credit) : '-'}
                          </td>
                          <td className="p-2.5">
                            <AttachmentUploader
                              attachmentUrl={entry.attachmentUrl}
                              attachmentName={entry.attachmentName}
                              onUpload={() => {}}
                              readOnly
                            />
                          </td>
                          <td className="p-2.5 text-center">
                            <button
                              onClick={() => onDeleteEntry(selectedAccount.id, entry.id)}
                              className="text-slate-400 hover:text-rose-600 p-1"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-400 font-bold border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              اختر حساباً من القائمة الجانبية أو قم بإضافة حساب جديد لعرض كشف الحساب
            </div>
          )}
        </div>
      </div>

      {/* Add Account Modal */}
      {showAddAccountModal && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <form onSubmit={handleCreateAccount} className="bg-white dark:bg-slate-900 p-6 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="font-black text-base text-slate-900 dark:text-white">إضافة حساب عميل أو مورد جديد</h3>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">اسم العميل / الشريك</label>
              <input
                type="text"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
                placeholder="مثال: شركة التوريدات العالمية"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">نوع الحساب</label>
                <select
                  value={accType}
                  onChange={(e) => setAccType(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
                >
                  <option value="customer">عميل آجل</option>
                  <option value="supplier">مورد / شركة</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">رقم الهاتف (اختياري)</label>
                <input
                  type="text"
                  value={accPhone}
                  onChange={(e) => setAccPhone(e.target.value)}
                  placeholder="0500000000"
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 px-3 py-2 rounded-lg text-xs font-bold outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setShowAddAccountModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-slate-500"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="bg-indigo-600 text-white font-bold px-4 py-2 rounded-lg text-xs"
              >
                حفظ الحساب
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
