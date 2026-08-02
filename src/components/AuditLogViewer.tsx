import React, { useState } from 'react';
import { History, Search, Shield, Filter, Download, User } from 'lucide-react';

export interface AuditLogEntry {
  id: string;
  timestamp: number;
  userEmail: string;
  action: string;
  category: string;
  details: string;
  oldValue?: string;
  newValue?: string;
}

interface AuditLogViewerProps {
  logs: AuditLogEntry[];
}

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({ logs }) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const categories = ['all', 'المصروفات', 'جرد النقدية', 'الإيداعات البنكية', 'الورديات', 'الذمم والحسابات'];

  const filteredLogs = logs.filter(log => {
    const matchCategory = selectedCategory === 'all' || log.category === selectedCategory;
    const matchSearch = (log.action + log.details + log.userEmail).toLowerCase().includes(search.toLowerCase());
    return matchCategory && matchSearch;
  });

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <History className="text-indigo-600 dark:text-indigo-400" size={22} />
            <span>سجل التعديلات والعمليات الإدارية (System Audit Log)</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            متابعة دقيقة لكل التغييرات والتعديلات التي تمت على النقدية، المصروفات، وإغلاق الورديات.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute right-3 top-2.5 text-slate-400" size={15} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في التعديلات..."
              className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 pr-9 pl-3 py-1.5 rounded-lg text-xs font-bold outline-none"
            />
          </div>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {cat === 'all' ? 'جميع الأنشطة' : cat}
          </button>
        ))}
      </div>

      {/* Logs Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs text-right">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <th className="p-3 font-bold">التاريخ والوقت</th>
              <th className="p-3 font-bold">المستخدم / الكاشير</th>
              <th className="p-3 font-bold">التصنيف</th>
              <th className="p-3 font-bold">نوع الإجراء</th>
              <th className="p-3 font-bold">تفاصيل الحركة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center p-8 text-slate-400 font-bold">
                  لا توجد سجلات تعديلات مسجلة تحت هذا التصنيف
                </td>
              </tr>
            ) : (
              filteredLogs.map(log => (
                <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="p-3 font-mono text-slate-500" dir="ltr">
                    {new Date(log.timestamp).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td className="p-3 font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <User size={13} className="text-slate-400" />
                    <span>{log.userEmail || 'كاشير الوردية'}</span>
                  </td>
                  <td className="p-3">
                    <span className="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded font-bold text-[10px]">
                      {log.category}
                    </span>
                  </td>
                  <td className="p-3 font-bold text-slate-900 dark:text-white">{log.action}</td>
                  <td className="p-3 text-slate-600 dark:text-slate-300 font-medium">{log.details}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
