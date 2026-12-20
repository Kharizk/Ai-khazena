import React, { useState, useMemo } from 'react';
import { 
  FileText, PlusCircle, Trash2, Printer, Search, ArrowRight, CheckCircle, 
  AlertCircle, ChevronDown, ChevronUp, Package, Calendar, User, ShoppingBag, 
  Layers, Database, FileSpreadsheet, Eye, RefreshCw
} from 'lucide-react';

export type GoodsReceiptItem = {
  id: string;
  name: string;      // اسم الصنف / البيان
  quantity: number;   // الكمية المستلمة
  unit: string;       // الوحدة (كرتون، حبة، كيلو، الخ)
  price?: number;     // سعر الوحدة المرجعي (اختياري)
  expiryDate?: string; // تاريخ الصلاحية
  notes?: string;     // حالة البضاعة أو ملاحظات
};

export type GoodsReceipt = {
  id: string;
  voucherNumber: string; // رقم السند التلقائي
  date: string;          // تاريخ الاستلام
  supplierName: string;  // اسم المورد
  receivedBy?: string;    // الموظف المستلم (تم إلغاؤه لكن نتركه اختيارياً للتوافق)
  poReference?: string;  // مرجع أمر الشراء أو الفاتورة
  items: GoodsReceiptItem[];
  notes?: string;        // ملاحظات السند العامة
  totalQuantity: number;
  totalAmount: number;
  createdAt: number;
};

interface GoodsReceiptManagerProps {
  goodsReceipts: GoodsReceipt[];
  onSaveReceipts: (updatedReceipts: GoodsReceipt[]) => void;
  formatNum: (num: number) => string;
  currentBranchName?: string;
  userName?: string;
  companyName?: string;
}

export function GoodsReceiptManager({
  goodsReceipts = [],
  onSaveReceipts,
  formatNum,
  currentBranchName = "الفرع الرئيسي",
  userName = "المستخدم الحالي",
  companyName = "الشركة التجارية"
}: GoodsReceiptManagerProps) {
  const [viewMode, setViewMode] = useState<'list' | 'create' | 'detail'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState<GoodsReceipt | null>(null);

  // Form State for creating a new receipt
  const [formSupplier, setFormSupplier] = useState('');
  const [formPoRef, setFormPoRef] = useState('');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formNotes, setFormNotes] = useState('');
  const [formItems, setFormItems] = useState<GoodsReceiptItem[]>([
    { id: '1', name: '', quantity: 1, unit: 'حبة', price: 0, expiryDate: '', notes: 'سليم' }
  ]);

  // Generate a random unique GRN number
  const generateGrnNumber = () => {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    return `GRN-${datePart}-${randomPart}`;
  };

  const [formGrnNumber, setFormGrnNumber] = useState(generateGrnNumber());

  // Available common units for dropdown
  const commonUnits = ['حبة', 'كرتون', 'علبة', 'كيس', 'كيلو', 'لتر', 'طرد', 'درزن'];

  const handleAddItemRow = () => {
    setFormItems(prev => [
      ...prev,
      {
        id: Math.random().toString(36).substr(2, 9),
        name: '',
        quantity: 1,
        unit: 'حبة',
        price: 0,
        expiryDate: '',
        notes: 'سليم'
      }
    ]);
  };

  const handleRemoveItemRow = (id: string) => {
    if (formItems.length === 1) return; // Keep at least one row
    setFormItems(prev => prev.filter(item => item.id !== id));
  };

  const handleUpdateItem = (id: string, field: keyof GoodsReceiptItem, value: any) => {
    setFormItems(prev => prev.map(item => {
      if (item.id === id) {
        return { ...item, [field]: value };
      }
      return item;
    }));
  };

  // Totals for current form
  const formTotals = useMemo(() => {
    return formItems.reduce((acc, item) => {
      const q = Number(item.quantity) || 0;
      const p = Number(item.price) || 0;
      return {
        qty: acc.qty + q,
        amount: acc.amount + (q * p)
      };
    }, { qty: 0, amount: 0 });
  }, [formItems]);

  const handleResetForm = () => {
    setFormSupplier('');
    setFormPoRef('');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormNotes('');
    setFormGrnNumber(generateGrnNumber());
    setFormItems([{ id: '1', name: '', quantity: 1, unit: 'حبة', price: 0, expiryDate: '', notes: 'سليم' }]);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSupplier.trim()) {
      alert('يرجى تحديد اسم المورد');
      return;
    }

    const emptyItems = formItems.filter(item => !item.name.trim());
    if (emptyItems.length > 0) {
      alert('يرجى ملء أسماء وبيانات كافة الأصناف المستلمة');
      return;
    }

    const newReceipt: GoodsReceipt = {
      id: Math.random().toString(36).substr(2, 9),
      voucherNumber: formGrnNumber,
      date: formDate,
      supplierName: formSupplier.trim(),
      receivedBy: userName, // يتم حفظ اسم المستخدم الحالي تلقائياً دون إدخاله يدوياً
      poReference: formPoRef.trim() || undefined,
      items: formItems.map(item => ({
        ...item,
        name: item.name.trim(),
        notes: item.notes?.trim()
      })),
      notes: formNotes.trim() || undefined,
      totalQuantity: formTotals.qty,
      totalAmount: formTotals.amount,
      createdAt: Date.now()
    };

    const updatedReceipts = [newReceipt, ...goodsReceipts];
    onSaveReceipts(updatedReceipts);
    
    // Switch to detail view of the newly created voucher
    setSelectedReceipt(newReceipt);
    setViewMode('detail');
    handleResetForm();
  };

  const handleDeleteReceipt = (id: string) => {
    if (window.confirm('هل أنت متأكد من رغبتك في حذف سند الاستلام هذا بشكل نهائي؟')) {
      const updated = goodsReceipts.filter(r => r.id !== id);
      onSaveReceipts(updated);
      setViewMode('list');
      setSelectedReceipt(null);
    }
  };

  // Filtered receipts for display
  const filteredReceipts = useMemo(() => {
    if (!searchQuery.trim()) return goodsReceipts;
    const q = searchQuery.toLowerCase();
    return goodsReceipts.filter(r => 
      r.voucherNumber.toLowerCase().includes(q) ||
      r.supplierName.toLowerCase().includes(q) ||
      (r.poReference && r.poReference.toLowerCase().includes(q)) ||
      r.items.some(item => item.name.toLowerCase().includes(q))
    );
  }, [goodsReceipts, searchQuery]);

  const handlePrint = (receipt: GoodsReceipt) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('فشل فتح نافذة الطباعة. يرجى تفعيل النوافذ المنبثقة.');
      return;
    }

    const itemsRows = receipt.items.map((item, idx) => `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 12px;">
        <td style="padding: 8px; text-align: center; border-left: 1px solid #e2e8f0;">${idx + 1}</td>
        <td style="padding: 8px; text-align: right; font-weight: bold; color: #0f172a; border-left: 1px solid #e2e8f0;">${item.name}</td>
        <td style="padding: 8px; text-align: center; font-family: monospace; font-weight: bold; border-left: 1px solid #e2e8f0;">${item.quantity}</td>
        <td style="padding: 8px; text-align: center; border-left: 1px solid #e2e8f0;">${item.unit}</td>
        <td style="padding: 8px; text-align: center; font-family: monospace; font-weight: bold; color: #b91c1c; border-left: 1px solid #e2e8f0;">${item.expiryDate || '-'}</td>
        <td style="padding: 8px; text-align: left; font-family: monospace; border-left: 1px solid #e2e8f0;">${item.price ? formatNum(item.price) : '0.00'}</td>
        <td style="padding: 8px; text-align: left; font-family: monospace; font-weight: bold; color: #1e3a8a; border-left: 1px solid #e2e8f0;">${item.price ? formatNum(item.quantity * item.price) : '0.00'}</td>
        <td style="padding: 8px; text-align: right; color: #475569; font-size: 11px;">${item.notes || '-'}</td>
      </tr>
    `).join('');

    printWindow.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8">
        <title>سند استلام بضاعة - ${receipt.voucherNumber}</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1e293b; margin: 30px; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
          .title { text-align: center; margin: 20px 0; }
          .title h1 { font-size: 20px; margin: 0; color: #0f172a; font-weight: 900; }
          .meta-grid { display: grid; grid-template-cols: 1fr 1fr; gap: 15px; margin-bottom: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; padding: 15px; border-radius: 8px; }
          .meta-item { font-size: 13px; line-height: 1.8; }
          .meta-item strong { color: #0f172a; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #cbd5e1; }
          th { background-color: #0f172a; color: white; padding: 10px; font-size: 12px; font-weight: bold; border: 1px solid #cbd5e1; }
          td { padding: 10px; border-bottom: 1px solid #cbd5e1; }
          .total-box { display: flex; justify-content: flex-end; margin-bottom: 30px; }
          .total-card { width: 300px; border: 1px solid #0f172a; border-radius: 8px; overflow: hidden; }
          .total-row { display: flex; justify-content: space-between; padding: 8px 12px; font-size: 13px; }
          .total-row.grand { background-color: #0f172a; color: white; font-weight: bold; }
          .notes { font-size: 12px; border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; background-color: #f8fafc; margin-bottom: 30px; }
          .signatures { display: flex; justify-content: space-between; margin-top: 40px; padding-top: 15px; border-top: 1px dashed #cbd5e1; }
          .signature-box { text-align: center; width: 180px; font-size: 12px; }
          .signature-line { height: 35px; border-bottom: 1px solid #0f172a; margin-bottom: 6px; }
          @media print {
            body { margin: 10px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin: 0; font-size: 22px; font-weight: 900; color: #1e3a8a; letter-spacing: -0.5px;">${companyName}</h1>
            <p style="margin: 4px 0 0 0; font-size: 12px; font-weight: bold; color: #475569;">${currentBranchName} - إدارة مستندات استلام البضائع</p>
          </div>
          <div style="text-align: left;">
            <p style="margin: 0; font-size: 12px; color: #475569; font-weight: 600;">تاريخ التوثيق: ${receipt.date}</p>
            <p style="margin: 3px 0 0 0; font-size: 11px; color: #64748b; font-family: monospace;">رقم المستند: ${receipt.voucherNumber}</p>
          </div>
        </div>

        <div class="title">
          <h1>سند استلام بضائع ودخول مستودع (GRN)</h1>
          <p style="margin: 5px 0 0 0; color: #475569; font-size: 12px;">مستند رسمي معتمد لإثبات حيازة وتوريد المواد للمطابقة المحاسبية</p>
        </div>

        <div class="meta-grid">
          <div class="meta-item">
            <strong>رقم السند:</strong> <span style="font-family: monospace; font-weight: bold; color: #1e3a8a;">${receipt.voucherNumber}</span><br>
            <strong>تاريخ الاستلام:</strong> <span>${receipt.date}</span><br>
            <strong>اسم المورد المعتمد:</strong> <span style="font-weight: 800; color: #0f172a;">${receipt.supplierName}</span>
          </div>
          <div class="meta-item">
            <strong>أمر الشراء / الفاتورة المرجعية:</strong> <span style="font-family: monospace;">${receipt.poReference || 'غير محدد'}</span><br>
            <strong>الفرع / المستودع:</strong> <span>${currentBranchName}</span><br>
            <strong>حالة الفحص والمطابقة:</strong> <span style="color: #16a34a; font-weight: bold;">✓ تم فحص البضاعة ومطابقتها دفترياً</span>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 40px; text-align: center;">#</th>
              <th style="text-align: right;">بيان الصنف والمواصفات</th>
              <th style="width: 70px; text-align: center;">الكمية</th>
              <th style="width: 70px; text-align: center;">الوحدة</th>
              <th style="width: 110px; text-align: center;">تاريخ الصلاحية</th>
              <th style="width: 100px; text-align: left;">سعر الوحدة</th>
              <th style="width: 120px; text-align: left;">القيمة التقديرية</th>
              <th style="text-align: right;">ملاحظات الفحص</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
          </tbody>
        </table>

        <div class="total-box">
          <div class="total-card">
            <div class="total-row" style="border-bottom: 1px solid #e2e8f0;">
              <span>إجمالي الكميات المستلمة:</span>
              <strong style="font-family: monospace;">${receipt.totalQuantity}</strong>
            </div>
            <div class="total-row grand">
              <span>القيمة التقديرية للبضاعة:</span>
              <span style="font-family: monospace;">${formatNum(receipt.totalAmount)} ر.س</span>
            </div>
          </div>
        </div>

        ${receipt.notes ? `
          <div class="notes">
            <strong>ملاحظات عامة وتفاصيل التوريد:</strong>
            <p style="margin: 5px 0 0 0; line-height: 1.6;">${receipt.notes}</p>
          </div>
        ` : ''}

        <div style="font-size: 11px; color: #64748b; background-color: #f1f5f9; padding: 12px; border-radius: 6px; margin-bottom: 30px; text-align: center; border: 1px solid #e2e8f0;">
          <strong>الإشعار المحاسبي:</strong> يُعد هذا المستند دليلاً ثبوتياً على توريد وحيازة البضائع المذكورة أعلاه. يترتب عليه محاسبياً: زيادة بند المخازن (Debit) في الأصول، ومطابقته مع استحقاق المورد (Credit) تمهيداً للصرف المالي.
        </div>

        <div class="signatures">
          <div class="signature-box">
            <p>أمين المستودع المستلم</p>
            <div class="signature-line"></div>
            <p style="font-size: 11px; color: #64748b;">التوقيع والختم</p>
          </div>
          <div class="signature-box">
            <p>سائق المورد / المندوب</p>
            <div class="signature-line"></div>
            <p style="font-size: 11px; color: #64748b;">التوقيع والاسم</p>
          </div>
          <div class="signature-box">
            <p>المدير المالي / التدقيق</p>
            <div class="signature-line"></div>
            <p style="font-size: 11px; color: #64748b;">الاعتماد والتفويض</p>
          </div>
        </div>

        <script>
          window.onload = function() { window.print(); }
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div id="goods-receipt-manager-section" className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 flex flex-col space-y-6">
      
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500 text-white rounded-xl shadow-md">
            <FileText size={22} />
          </div>
          <div>
            <h3 className="font-black text-slate-800 dark:text-slate-100 text-[16px] flex items-center gap-2">
              <span>قسم مستندات وإثباتات الجرد</span>
              <span className="text-[11px] font-extrabold text-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded-full">المستندات</span>
            </h3>
            <p className="text-xs text-slate-550 dark:text-slate-400 mt-1">توليد وتحرير سندات استلام البضائع والمطابقات الرسمية وتوثيقها بالخزائن</p>
          </div>
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          {viewMode !== 'list' && (
            <button
              onClick={() => { setViewMode('list'); setSelectedReceipt(null); }}
              className="flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              <ArrowRight size={14} />
              <span>الرجوع للدفتر</span>
            </button>
          )}
          {viewMode === 'list' && (
            <button
              onClick={() => { handleResetForm(); setViewMode('create'); }}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-xs font-bold rounded-xl shadow-lg shadow-indigo-500/15 transition-all active:scale-95 cursor-pointer"
            >
              <PlusCircle size={15} />
              <span>تحرير سند استلام جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Accounting and Control Info Banner */}
      <div className="bg-indigo-50/40 dark:bg-slate-850/40 border border-indigo-100/50 dark:border-slate-800 p-4 rounded-xl text-slate-700 dark:text-slate-300 space-y-2">
        <div className="flex items-center gap-2 text-indigo-750 dark:text-indigo-400 font-bold text-xs">
          <Database size={15} />
          <span>الأثر المحاسبي والرقابي على حركة المخزون والتدفقات</span>
        </div>
        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
          استلام البضائع هو خط الدفاع الأول لمنع تلاعب وفروقات الجرد. يقوم هذا القسم بتسجيل عمليات التوريد بشكل دفتري وقانوني معتمد. محاسبياً: تزيد قيمة البضائع المستلمة حساب الأصول المتداولة (مدين)، بينما تترتب في الجانب الدائن التزامات مستحقة للموردين أو خصومات من حساب النقدية.
        </p>
      </div>

      {/* View 1: List view of Goods Receipts */}
      {viewMode === 'list' && (
        <div className="space-y-4">
          
          {/* Search bar */}
          <div className="relative">
            <span className="absolute inset-y-0 right-3 flex items-center text-slate-400 pointer-events-none">
              <Search size={16} />
            </span>
            <input
              type="text"
              placeholder="البحث برقم السند، اسم المورد، الموظف المستلم أو محتوى الأصناف..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-4 pr-10 py-2.5 bg-slate-50 focus:bg-white dark:bg-slate-950/50 dark:focus:bg-slate-950 border border-slate-200 focus:border-indigo-500 dark:border-slate-800 focus:ring-2 focus:ring-indigo-100 rounded-xl text-xs font-semibold outline-none transition-all placeholder:text-slate-400 text-slate-800 dark:text-slate-200"
            />
          </div>

          {/* List display */}
          {filteredReceipts.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/50 dark:bg-slate-950/20">
              <Package className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
              <p className="text-xs text-slate-400 dark:text-slate-500 font-bold">لا يوجد أي سندات استلام بضائع مسجلة حالياً.</p>
              {searchQuery && <p className="text-[11px] text-slate-400 mt-1">جرّب البحث بعبارة أخرى أو تصفية العبارات.</p>}
            </div>
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredReceipts.map((receipt) => (
                <div 
                  key={receipt.id} 
                  className="p-4 hover:bg-slate-50 dark:hover:bg-slate-850/50 transition-colors flex flex-col md:flex-row justify-between items-start md:items-center gap-4 cursor-pointer"
                  onClick={() => { setSelectedReceipt(receipt); setViewMode('detail'); }}
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[13px] font-black text-slate-850 dark:text-slate-100">{receipt.voucherNumber}</span>
                      <span className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded-md">
                        مورد: {receipt.supplierName}
                      </span>
                    </div>
                    
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 font-bold font-sans">
                      <span className="flex items-center gap-1"><Calendar size={13} /> {receipt.date}</span>
                      {receipt.poReference && <span className="flex items-center gap-1"><ShoppingBag size={13} /> مرجع الشراء: {receipt.poReference}</span>}
                      <span className="flex items-center gap-1 text-slate-650 dark:text-slate-300"><Layers size={13} /> عدد الأصناف: {receipt.items.length} ({receipt.totalQuantity} وحدة)</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto justify-between border-t md:border-t-0 border-slate-100 dark:border-slate-800/80 pt-3 md:pt-0">
                    <div className="text-left font-mono">
                      <p className="text-xs text-slate-400 font-bold">القيمة التقديرية</p>
                      <p className="text-sm font-black text-slate-850 dark:text-white">{formatNum(receipt.totalAmount)} <span className="text-[10px] font-bold">ر.س</span></p>
                    </div>
                    
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button 
                        onClick={() => handlePrint(receipt)}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors"
                        title="طباعة السند فورا"
                      >
                        <Printer size={15} />
                      </button>
                      <button 
                        onClick={() => handleDeleteReceipt(receipt.id)}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-950/60 rounded-lg text-rose-600 dark:text-rose-400 transition-colors"
                        title="حذف السند"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* View 2: Create a new Goods Receipt Form */}
      {viewMode === 'create' && (
        <form onSubmit={handleSaveForm} className="space-y-6">
          
          <div className="bg-slate-50 dark:bg-slate-950/40 border border-slate-200/60 dark:border-slate-800 p-5 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Header / Meta fields */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">رقم سند الاستلام (تلقائي)</label>
              <input
                type="text"
                value={formGrnNumber}
                readOnly
                className="w-full p-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-mono font-bold text-slate-550 dark:text-slate-450 outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">تاريخ الاستلام الفعلي</label>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full p-2.5 bg-white focus:bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">اسم المورد بوضوح <span className="text-rose-500">*</span></label>
              <input
                type="text"
                required
                placeholder="مثال: شركة المراعي المحدودة، مؤسسة الغذاء"
                value={formSupplier}
                onChange={(e) => setFormSupplier(e.target.value)}
                className="w-full p-2.5 bg-white focus:bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">رقم أمر الشراء / الفاتورة (إن وجد)</label>
              <input
                type="text"
                placeholder="مثال: PO-45920 / INV-8492"
                value={formPoRef}
                onChange={(e) => setFormPoRef(e.target.value)}
                className="w-full p-2.5 bg-white focus:bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">اسم فرع التخزين</label>
              <input
                type="text"
                value={currentBranchName}
                readOnly
                className="w-full p-2.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-550 dark:text-slate-450 outline-none"
              />
            </div>

          </div>

          {/* Items Section */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h4 className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Package size={15} /> الأصناف والمواد المستلمة فعلياً للجرد
              </h4>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/80 px-3 py-1.5 text-[11px] font-extrabold rounded-lg transition-all"
              >
                <PlusCircle size={13} /> إضافة صنف آخر
              </button>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3 text-center w-12">#</th>
                    <th className="p-3">بيان الصنف المستلم بوضوح <span className="text-rose-500">*</span></th>
                    <th className="p-3 w-24">الكمية المستلمة</th>
                    <th className="p-3 w-28">الوحدة</th>
                    <th className="p-3 w-32">تاريخ الصلاحية</th>
                    <th className="p-3 w-32">سعر التكلفة المرجعي</th>
                    <th className="p-3 w-32">إجمالي مالي</th>
                    <th className="p-3">ملاحظات الفحص / الجودة</th>
                    <th className="p-3 text-center w-12">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {formItems.map((item, index) => {
                    const rowTotal = (Number(item.quantity) || 0) * (Number(item.price) || 0);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/20">
                        <td className="p-3 text-center font-bold text-slate-400 font-mono">{index + 1}</td>
                        <td className="p-2">
                          <input
                            type="text"
                            required
                            placeholder="مثال: حليب المراعي كامل الدسم 1 لتر"
                            value={item.name}
                            onChange={(e) => handleUpdateItem(item.id, 'name', e.target.value)}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 rounded-lg outline-none font-semibold text-slate-800 dark:text-slate-100"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            required
                            min="0.01"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => handleUpdateItem(item.id, 'quantity', Number(e.target.value) || 0)}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 rounded-lg outline-none font-mono text-center font-bold text-slate-800 dark:text-slate-100"
                          />
                        </td>
                        <td className="p-2">
                          <select
                            value={item.unit}
                            onChange={(e) => handleUpdateItem(item.id, 'unit', e.target.value)}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-semibold text-slate-800 dark:text-slate-100"
                          >
                            {commonUnits.map(u => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </td>
                        <td className="p-2 w-36">
                          <input
                            type="date"
                            value={item.expiryDate || ''}
                            onChange={(e) => handleUpdateItem(item.id, 'expiryDate', e.target.value)}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 rounded-lg outline-none font-semibold text-slate-800 dark:text-slate-100 text-[11px]"
                          />
                        </td>
                        <td className="p-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.price || ''}
                            placeholder="0.00"
                            onChange={(e) => handleUpdateItem(item.id, 'price', Number(e.target.value) || 0)}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:border-indigo-500 rounded-lg outline-none font-mono text-left font-bold text-slate-800 dark:text-slate-100"
                          />
                        </td>
                        <td className="p-3 text-left font-mono font-bold text-slate-800 dark:text-slate-100">
                          {formatNum(rowTotal)} ر.س
                        </td>
                        <td className="p-2">
                          <input
                            type="text"
                            placeholder="مثال: مغلف بالكرتون وسليم"
                            value={item.notes || ''}
                            onChange={(e) => handleUpdateItem(item.id, 'notes', e.target.value)}
                            className="w-full p-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg outline-none font-semibold text-slate-700 dark:text-slate-300"
                          />
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            disabled={formItems.length === 1}
                            onClick={() => handleRemoveItemRow(item.id)}
                            className={`p-1.5 rounded-lg transition-colors ${formItems.length === 1 ? 'text-slate-300 dark:text-slate-700 cursor-not-allowed' : 'text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30'}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Form Totals Card */}
            <div className="flex justify-end pt-3">
              <div className="bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 rounded-xl p-4 w-72 space-y-2">
                <div className="flex justify-between text-xs font-bold text-slate-550 dark:text-slate-400">
                  <span>إجمالي بنود الاستلام:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{formItems.length} أصناف</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-550 dark:text-slate-400">
                  <span>إجمالي كميات البضاعة:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{formTotals.qty} وحدة</span>
                </div>
                <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between text-xs font-black text-slate-850 dark:text-white">
                  <span>القيمة التقديرية للبضاعة:</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400">{formatNum(formTotals.amount)} ر.س</span>
                </div>
              </div>
            </div>

            {/* Voucher Notes */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">ملاحظات عامة للتوريد والتسليم</label>
              <textarea
                placeholder="دون أي ملاحظات إضافية حول التوريد كاسم السائق أو رقم الشاحنة أو أي شروط معينة للاستلام..."
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                rows={3}
                className="w-full p-3 bg-white focus:bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-end gap-3 border-t border-slate-100 dark:border-slate-800 pt-5">
            <button
              type="button"
              onClick={() => { setViewMode('list'); handleResetForm(); }}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              إلغاء التحرير
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 text-xs font-bold rounded-xl shadow-lg shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer"
            >
              <CheckCircle size={15} />
              <span>اعتماد السند وحفظه بالخزينة</span>
            </button>
          </div>

        </form>
      )}

      {/* View 3: Detailed view of a single Goods Receipt */}
      {viewMode === 'detail' && selectedReceipt && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-950/20 p-4 rounded-xl border border-slate-100 dark:border-slate-850">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-xs font-black text-emerald-600">✓ السند معتمد ومطابق للحالة الفعلية</span>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => handlePrint(selectedReceipt)}
                className="flex items-center gap-1 bg-slate-900 hover:bg-slate-850 text-white dark:bg-slate-100 dark:hover:bg-slate-200 dark:text-slate-900 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer"
              >
                <Printer size={13} />
                <span>طباعة السند فورا</span>
              </button>
              <button 
                onClick={() => handleDeleteReceipt(selectedReceipt.id)}
                className="p-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 rounded-lg text-rose-600 dark:text-rose-400 transition-colors"
                title="حذف هذا السند نهائيا"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            
            {/* Title / Details Header */}
            <div className="text-center pb-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-extrabold text-indigo-600 dark:text-indigo-400 text-sm tracking-wide">{companyName}</h3>
              <h4 className="font-extrabold text-slate-850 dark:text-white text-base mt-1">سند استلام بضائع ودخول مستودع (GRN)</h4>
              <p className="font-mono text-xs text-slate-400 font-bold mt-1">{selectedReceipt.voucherNumber}</p>
            </div>

            {/* Info Fields */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
              <div className="p-3 bg-slate-50 dark:bg-slate-950/30 border border-slate-100 dark:border-slate-800/80 rounded-xl flex justify-between items-center">
                <span className="text-slate-400 font-bold">تاريخ الاستلام:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedReceipt.date}</span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-950/30 border border-slate-100 dark:border-slate-800/80 rounded-xl flex justify-between items-center">
                <span className="text-slate-400 font-bold">اسم المورد المعتمد:</span>
                <span className="font-extrabold text-indigo-600 dark:text-indigo-400">{selectedReceipt.supplierName}</span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-950/30 border border-slate-100 dark:border-slate-800/80 rounded-xl flex justify-between items-center">
                <span className="text-slate-400 font-bold">رقم أمر الشراء / الفاتورة:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedReceipt.poReference || '-'}</span>
              </div>
            </div>

            {/* Items Table */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mt-4">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-400 font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3 text-center w-12">#</th>
                    <th className="p-3">بيان الصنف بوضوح</th>
                    <th className="p-3 w-24 text-center">الكمية</th>
                    <th className="p-3 w-28 text-center">الوحدة</th>
                    <th className="p-3 w-32 text-center">تاريخ الصلاحية</th>
                    <th className="p-3 w-32 text-left">سعر التكلفة</th>
                    <th className="p-3 w-32 text-left">الإجمالي الفرعي</th>
                    <th className="p-3">ملاحظات الفحص والتدقيق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedReceipt.items.map((item, idx) => {
                    const total = (item.quantity || 0) * (item.price || 0);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-850/20">
                        <td className="p-3 text-center font-bold text-slate-400 font-mono">{idx + 1}</td>
                        <td className="p-3 font-extrabold text-slate-800 dark:text-slate-200">{item.name}</td>
                        <td className="p-3 text-center font-mono font-bold">{item.quantity}</td>
                        <td className="p-3 text-center font-bold text-slate-600 dark:text-slate-400">{item.unit}</td>
                        <td className="p-3 text-center font-mono font-bold text-rose-600 dark:text-rose-400">{item.expiryDate || '-'}</td>
                        <td className="p-3 text-left font-mono font-bold text-slate-700 dark:text-slate-300">{item.price ? formatNum(item.price) : '0.00'} ر.س</td>
                        <td className="p-3 text-left font-mono font-black text-indigo-600 dark:text-indigo-400">{formatNum(total)} ر.س</td>
                        <td className="p-3 text-slate-550 dark:text-slate-400 font-semibold">{item.notes || '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Total and notes summary */}
            <div className="flex flex-col sm:flex-row justify-between gap-6 pt-4">
              <div className="flex-1 bg-slate-50 dark:bg-slate-850 p-4 rounded-xl border border-slate-100 dark:border-slate-800 text-xs">
                <span className="font-bold text-slate-500 block mb-1">ملاحظات السند العامة:</span>
                <p className="text-slate-700 dark:text-slate-300 font-semibold">{selectedReceipt.notes || 'لا يوجد ملاحظات إضافية مسجلة.'}</p>
              </div>

              <div className="w-full sm:w-72 bg-indigo-50/50 dark:bg-slate-950/50 border border-indigo-100/60 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between font-bold text-slate-500">
                  <span>إجمالي كمية التوريد:</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200">{selectedReceipt.totalQuantity} وحدة</span>
                </div>
                <div className="border-t border-indigo-100/50 dark:border-slate-800 pt-2 flex justify-between font-black text-slate-850 dark:text-white">
                  <span>إجمالي قيمة السند التقديرية:</span>
                  <span className="font-mono text-indigo-600 dark:text-indigo-400 text-sm">{formatNum(selectedReceipt.totalAmount)} ر.س</span>
                </div>
              </div>
            </div>

          </div>

          <div className="flex justify-between items-center">
            <button
              onClick={() => { setViewMode('list'); setSelectedReceipt(null); }}
              className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              <ArrowRight size={14} />
              <span>العودة لدفتر المستندات</span>
            </button>
            
            <p className="text-[10px] text-slate-400 font-bold">تم تحرير السند بتاريخ: {new Date(selectedReceipt.createdAt).toLocaleString('ar-SA')}</p>
          </div>
        </div>
      )}

    </div>
  );
}
