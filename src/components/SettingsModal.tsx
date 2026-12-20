import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {ArrowRight, Settings, Trash2, ShieldAlert, Plus, Store, UserCog, Edit2, ChevronDown, Check, Monitor, Printer, ChevronLeft, Building, Globe, Smartphone, Image, Upload} from "lucide-react";
import defaultLogo from "../assets/images/logo_1784834509010.jpg";

const SavedNamesManager = ({ savedNames, addSavedName, removeSavedName }: any) => {
  const [activeCategory, setActiveCategory] = useState<string>("expenses");
  const [newName, setNewName] = useState("");

  const categories = [
    { key: "expenses", label: "بنود المصروفات" },
    { key: "companyPayments", label: "دفعات الشركات" },
    { key: "customerTransfers", label: "تحويلات العملاء/المناديب" },
    { key: "expenseRefunds", label: "مردودات المصروفات" },
    { key: "pendingFundsOwedToUs", label: "أسماء أموال لنا" },
    { key: "pendingFundsOwedByUs", label: "أسماء أموال علينا" },
    { key: "cashDeposits", label: "جهات التوريد" },
    { key: "customCashAmounts", label: "فئات كاش مخصصة" },
    { key: "posData", label: "نقاط البيع" }
  ];

  const handleAdd = (e: any) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addSavedName(activeCategory, newName.trim());
    setNewName("");
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 p-4 md:p-6 bg-white dark:bg-slate-900 print:bg-white">
      <div className="md:w-1/3 flex flex-col gap-1">
        {categories.map(cat => (
          <button
            key={cat.key}
            onClick={() => setActiveCategory(cat.key)}
            className={"text-right px-4 py-3 rounded-2xl font-semibold text-sm transition-colors " + (activeCategory === cat.key ? "bg-blue-50 text-blue-700" : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50")}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="md:w-2/3 flex flex-col">
        <form onSubmit={handleAdd} className="flex gap-2 mb-4">
          <input
            type="text"
            value={newName}
            onChange={e => setNewName(e.target.value)}
            placeholder="إضافة اسم جديد..."
            className="flex-1 bg-slate-50 dark:bg-slate-800/50 border-none outline-none focus:ring-2 focus:ring-blue-500 rounded-2xl px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 transition-all"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-2xl font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            إضافة
          </button>
        </form>

        <div className="flex flex-col gap-1 max-h-[300px] overflow-y-auto">
          {(!savedNames?.[activeCategory] || savedNames[activeCategory].length === 0) ? (
            <div className="text-center py-6 text-slate-400 font-medium">لا توجد أسماء محفوظة.</div>
          ) : (
            (savedNames?.[activeCategory] || []).map((name: string) => (
              <div key={name} className="flex items-center justify-between px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50 rounded-2xl transition-colors group">
                <span className="font-semibold text-slate-700 dark:text-slate-300">{name}</span>
                <button
                  onClick={() => removeSavedName(activeCategory, name)}
                  className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-2 rounded-xl transition-colors opacity-0 md:group-hover:opacity-100 transition-opacity"
                  title="حذف"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const SettingsModalComponent = ({
  show, onClose,
  companyName, setCompanyName,
  theme, setTheme,
  uiScale, setUiScale,
  thermalMargins, setThermalMargins,
  clearHistory,
  branches, adminUsers,
  handleUpdateBranch, handleDeleteBranch, handleUpdateUser,
  setShowAddBranchModal,
  user, userProfile,
  savedNames, addSavedName, removeSavedName,
  appLogoUrl, setAppLogoUrl,
  faviconLogoUrl, setFaviconLogoUrl,
  pwaLogoUrl, setPwaLogoUrl,
  printLogoUrl, setPrintLogoUrl,
  logoSize, setLogoSize,
  logoPosition, setLogoPosition,
  logoBg, setLogoBg,
  showAppLogo, setShowAppLogo,
  showPrintLogo, setShowPrintLogo,
  handleSaveCompanySettings, isSavingSettings
}: any) => {

  const [expandedSection, setExpandedSection] = useState<string | null>(null);

  const toggleSection = (id: string) => {
    setExpandedSection(expandedSection === id ? null : id);
  };

  const SectionCard = ({ id, icon: Icon, title, subtitle, children, bg = "bg-slate-100 dark:bg-slate-800", text = "text-slate-700 dark:text-slate-300" }: any) => {
    const isExpanded = expandedSection === id;
    
    return (
      <div className="bg-white dark:bg-slate-900 print:bg-white rounded-[1.5rem] overflow-hidden mb-4 shadow-sm transition-all border border-slate-100 dark:border-slate-800">
        <button 
          onClick={() => toggleSection(id)}
          className="w-full flex items-center justify-between p-4 sm:p-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50 transition-colors text-right"
        >
          <div className="flex items-center gap-4">
            <div className={"w-12 h-12 rounded-full flex items-center justify-center shrink-0 " + bg + " " + text}>
              <Icon size={24} strokeWidth={2} />
            </div>
            <div className="pr-1">
              <h3 className="text-[17px] font-medium text-slate-900 dark:text-white">{title}</h3>
              {subtitle && <p className="text-[13.5px] text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>}
            </div>
          </div>
          <div className="shrink-0 text-slate-400">
            {isExpanded ? <ChevronDown size={24} /> : <ChevronLeft size={24} />}
          </div>
        </button>
        
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="border-t border-slate-100 dark:border-slate-800">
                {children}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={{ duration: 0.3, type: "spring", bounce: 0 }} className="fixed inset-0 z-[100] bg-[#f2f4f7] dark:bg-slate-950 overflow-y-auto print:hidden" dir="rtl">
          
          <div className="sticky top-0 z-30 bg-[#f2f4f7] dark:bg-slate-950/90 backdrop-blur-xl px-4 py-3 sm:py-5 flex items-center shadow-sm">
             <div className="max-w-3xl mx-auto w-full flex items-center gap-4">
                 <button onClick={onClose} className="w-10 h-10 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 dark:bg-slate-700 active:bg-slate-300 rounded-full transition-colors text-slate-700 dark:text-slate-300">
                   <ArrowRight size={24} />
                 </button>
                 <h2 className="text-2xl font-medium text-slate-800 dark:text-slate-200">
                   الإعدادات
                 </h2>
             </div>
          </div>
          
          <div className="p-4 pt-2 sm:p-6 max-w-3xl mx-auto pb-24">
             <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3 px-2 mt-4">إعدادات عامة</div>

             <SectionCard id="company" icon={Building} bg="bg-blue-100" text="text-blue-600" title="المؤسسة" subtitle="اسم الشركة وتفاصيل الإيصال والشعار">
               <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 print:bg-white">
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                     <div className="w-full">
                        <label className="block text-sm font-semibold text-slate-600 dark:text-slate-400 mb-2">اسم الشركة / المؤسسة</label>
                        <input type="text" value={companyName} onChange={e => setCompanyName(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800/40 focus:ring-2 focus:ring-blue-500 rounded-xl px-4 py-3 font-semibold text-slate-800 dark:text-slate-200 outline-none transition-all placeholder:font-normal placeholder:text-slate-400" placeholder="اكتب اسم الشركة هنا..." />
                     </div>
                  </div>

                  <div className="w-full border-t border-slate-100 dark:border-slate-800/60 pt-6 mt-6">
                     <h4 className="font-bold text-slate-900 dark:text-white text-base mb-1 flex items-center gap-2">
                        <Image className="text-blue-600" size={20} />
                        التحكم الشامل بشعارات وأيقونات النظام بالكامل (Full Branding Suite)
                     </h4>
                     <p className="text-slate-500 dark:text-slate-400 text-xs mb-6">
                        تخصيص كامل لكافة شعارات التطبيق: الشعار الداخلي، أيقونة المتصفح (Favicon)، أيقونة الأندرويد وصفحة البداية (PWA Launcher)، وشعار الإيصالات والطباعة.
                     </p>

                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* 1. الشعار الداخلي */}
                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                           <div>
                              <div className="flex items-center gap-2 mb-2">
                                 <Building size={18} className="text-blue-500" />
                                 <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">1. الشعار الداخلي (Header & Login Logo)</span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">يُعرض في الهيدر العلوي، وشاشة الدخول، وتفاصيل الحسابات.</p>
                              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
                                 <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-lg p-1.5 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
                                    <img src={appLogoUrl || defaultLogo} alt="الشعار الداخلي" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">المصدر الحالي:</span>
                                    <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate block">{appLogoUrl ? 'صورة مخصصة' : 'الافتراضي'}</span>
                                 </div>
                              </div>
                           </div>
                           <div className="flex gap-2">
                              <label htmlFor="input-app-logo" className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-3 rounded-xl cursor-pointer text-center transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-95">
                                  <Upload size={14} />
                                  <span>رفع صورة</span>
                               </label>
                               <input id="input-app-logo" type="file" accept="image/*" className="hidden" onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                     const reader = new FileReader();
                                     reader.onload = (ev) => ev.target?.result && setAppLogoUrl(ev.target.result as string);
                                     reader.readAsDataURL(file);
                                  }
                               }} />
                              {appLogoUrl && (
                                 <button type="button" onClick={() => setAppLogoUrl("")} className="bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 text-xs font-bold px-3 py-2 rounded-xl transition-colors">
                                    <Trash2 size={14} />
                                 </button>
                              )}
                           </div>
                        </div>

                        {/* 2. لوجو التبويب والمتصفح (Favicon) */}
                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                           <div>
                              <div className="flex items-center gap-2 mb-2">
                                 <Globe size={18} className="text-emerald-500" />
                                 <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">2. لوجو المتصفح والتبويب (Browser Favicon)</span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">يُعرض في أعلى تبويب المتصفح (Chrome, Safari, Edge).</p>
                              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
                                 <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-lg p-1.5 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
                                    <img src={faviconLogoUrl || appLogoUrl || defaultLogo} alt="أيقونة التبويب" className="w-8 h-8 object-contain" referrerPolicy="no-referrer" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">المصدر الحالي:</span>
                                    <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate block">{faviconLogoUrl ? 'أيقونة تبويب مخصصة' : 'افتراضي النظام'}</span>
                                 </div>
                              </div>
                           </div>
                           <div className="flex gap-2">
                              <label htmlFor="input-favicon-logo" className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-3 rounded-xl cursor-pointer text-center transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-95">
                                  <Upload size={14} />
                                  <span>رفع أيقونة Tab</span>
                               </label>
                               <input id="input-favicon-logo" type="file" accept="image/*" className="hidden" onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                     const reader = new FileReader();
                                     reader.onload = (ev) => ev.target?.result && setFaviconLogoUrl(ev.target.result as string);
                                     reader.readAsDataURL(file);
                                  }
                               }} />
                              {faviconLogoUrl && (
                                 <button type="button" onClick={() => setFaviconLogoUrl("")} className="bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 text-xs font-bold px-3 py-2 rounded-xl transition-colors">
                                    <Trash2 size={14} />
                                 </button>
                              )}
                           </div>
                        </div>

                        {/* 3. شعار الأندرويد وسطح المكتب (PWA Launcher Icon) */}
                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                           <div>
                              <div className="flex items-center gap-2 mb-2">
                                 <Smartphone size={18} className="text-purple-500" />
                                 <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">3. شعار الاندرويد والسطح المكتب (PWA App Icon)</span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">رمز اختصار التطبيق على شاشة الجوال وسطح المكتب.</p>
                              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
                                 <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-2xl p-1.5 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700 shadow-sm">
                                    <img src={pwaLogoUrl || appLogoUrl || defaultLogo} alt="أيقونة PWA" className="w-12 h-12 object-contain rounded-xl" referrerPolicy="no-referrer" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">المصدر الحالي:</span>
                                    <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate block">{pwaLogoUrl ? 'أيقونة تطبيق مخصصة' : 'مستنتج من الشعار'}</span>
                                 </div>
                              </div>
                           </div>
                           <div className="flex gap-2">
                              <label htmlFor="input-pwa-logo" className="flex-1 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2 px-3 rounded-xl cursor-pointer text-center transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-95">
                                  <Upload size={14} />
                                  <span>رفع أيقونة App</span>
                               </label>
                               <input id="input-pwa-logo" type="file" accept="image/*" className="hidden" onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                     const reader = new FileReader();
                                     reader.onload = (ev) => ev.target?.result && setPwaLogoUrl(ev.target.result as string);
                                     reader.readAsDataURL(file);
                                  }
                               }} />
                              {pwaLogoUrl && (
                                 <button type="button" onClick={() => setPwaLogoUrl("")} className="bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 text-xs font-bold px-3 py-2 rounded-xl transition-colors">
                                    <Trash2 size={14} />
                                 </button>
                              )}
                           </div>
                        </div>

                        {/* 4. شعار الإيصالات الحرارية والطباعة */}
                        <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                           <div>
                              <div className="flex items-center gap-2 mb-2">
                                 <Printer size={18} className="text-indigo-500" />
                                 <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">4. شعار الطباعة والإيصالات الحرارية (Print Logo)</span>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">يُطبع أعلى فواتير الكاشير والتقارير المالية المطبوعة.</p>
                              <div className="flex items-center gap-4 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 mb-3">
                                 <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-lg p-1.5 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
                                    <img src={printLogoUrl || appLogoUrl || defaultLogo} alt="شعار الطباعة" className="max-h-full max-w-full object-contain grayscale" referrerPolicy="no-referrer" />
                                 </div>
                                 <div className="flex-1 min-w-0">
                                    <span className="text-[11px] font-bold text-slate-400 block mb-1">المصدر الحالي:</span>
                                    <span className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate block">{printLogoUrl ? 'شعار طباعة مخصص' : 'نفس الشعار الداخلي'}</span>
                                 </div>
                              </div>
                           </div>
                           <div className="flex gap-2">
                              <label htmlFor="input-print-logo" className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 px-3 rounded-xl cursor-pointer text-center transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-95">
                                  <Upload size={14} />
                                  <span>رفع شعار طباعة</span>
                               </label>
                               <input id="input-print-logo" type="file" accept="image/*" className="hidden" onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                     const reader = new FileReader();
                                     reader.onload = (ev) => ev.target?.result && setPrintLogoUrl(ev.target.result as string);
                                     reader.readAsDataURL(file);
                                  }
                               }} />
                              {printLogoUrl && (
                                 <button type="button" onClick={() => setPrintLogoUrl("")} className="bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20 text-xs font-bold px-3 py-2 rounded-xl transition-colors">
                                    <Trash2 size={14} />
                                 </button>
                              )}
                           </div>
                        </div>
                     </div>
                  </div>

                   <div className="w-full border-t border-slate-100 dark:border-slate-800/60 pt-6 mt-6">
                      {/* أدوات التحكم الإضافية بالحجم والموضع والخلفية للشعار */}
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 mb-6">
                         <h5 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-3 flex items-center gap-2">
                            <Settings size={16} className="text-blue-500" />
                            التحكم بمظهر الشعار العلوي (الموضع، الحجم والخلفية)
                         </h5>
                         <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {/* 1. حجم الشعار */}
                            <div>
                               <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">ارتفاع الشعار ({logoSize || 36}px)</label>
                               <input 
                                  type="range" 
                                  min="24" 
                                  max="64" 
                                  step="2" 
                                  value={logoSize || 36} 
                                  onChange={(e) => setLogoSize?.(Number(e.target.value))} 
                                  className="w-full accent-blue-600 cursor-pointer"
                               />
                            </div>

                            {/* 2. موضع الشعار */}
                            <div>
                               <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">موضع الشعار الهيدر</label>
                               <div className="flex bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                                  <button type="button" onClick={() => setLogoPosition?.('right')} className={`flex-1 py-1.5 rounded-lg transition-colors ${logoPosition === 'right' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>يمين</button>
                                  <button type="button" onClick={() => setLogoPosition?.('center')} className={`flex-1 py-1.5 rounded-lg transition-colors ${logoPosition === 'center' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>وسط</button>
                                  <button type="button" onClick={() => setLogoPosition?.('left')} className={`flex-1 py-1.5 rounded-lg transition-colors ${logoPosition === 'left' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>يسار</button>
                               </div>
                            </div>

                            {/* 3. خلفية مربع الشعار */}
                            <div>
                               <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">خلفية الشعار</label>
                               <div className="flex bg-white dark:bg-slate-900 rounded-xl p-1 border border-slate-200 dark:border-slate-800 text-xs font-bold">
                                  <button type="button" onClick={() => setLogoBg?.('white')} className={`flex-1 py-1.5 rounded-lg transition-colors ${logoBg === 'white' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>أبيض</button>
                                  <button type="button" onClick={() => setLogoBg?.('transparent')} className={`flex-1 py-1.5 rounded-lg transition-colors ${logoBg === 'transparent' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>شفاف</button>
                                  <button type="button" onClick={() => setLogoBg?.('dark')} className={`flex-1 py-1.5 rounded-lg transition-colors ${logoBg === 'dark' ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-400'}`}>داكن</button>
                               </div>
                            </div>
                         </div>
                      </div>

                       {/* أدوات التحكم بإظهار وإخفاء الشعارات (Visibility Controls) */}
                       <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 mb-6 text-right" dir="rtl">
                          <h5 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-3 flex items-center gap-2">
                             <Settings size={16} className="text-indigo-500" />
                             إظهار وإخفاء الشعارات من أي مكان بالنظام بالكامل
                          </h5>
                          <div className="flex flex-col gap-3">
                             {/* 1. إظهار/إخفاء شعار التطبيق */}
                             <label className="flex items-start gap-3 cursor-pointer p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 transition-colors">
                                <input 
                                   type="checkbox" 
                                   checked={showAppLogo !== false} 
                                   onChange={(e) => setShowAppLogo?.(e.target.checked)} 
                                   className="w-5 h-5 rounded-[4px] border-slate-300 dark:border-slate-600 accent-indigo-600 cursor-pointer mt-0.5"
                                />
                                <div className="flex-1">
                                   <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200">إظهار شعار المؤسسة في واجهات التطبيق</span>
                                   <span className="block text-xs text-slate-500 dark:text-slate-400">عند إلغائه يتم إخفاء اللوجو من الهيدر العلوي وشاشات النظام لتوفير مساحة واجهة نظيفة ومخصصة بالكامل.</span>
                                </div>
                             </label>

                             {/* 2. إظهار/إخفاء شعار الإيصال */}
                             <label className="flex items-start gap-3 cursor-pointer p-2 rounded-xl hover:bg-white dark:hover:bg-slate-900 transition-colors">
                                <input 
                                   type="checkbox" 
                                   checked={showPrintLogo !== false} 
                                   onChange={(e) => setShowPrintLogo?.(e.target.checked)} 
                                   className="w-5 h-5 rounded-[4px] border-slate-300 dark:border-slate-600 accent-indigo-600 cursor-pointer mt-0.5"
                                />
                                <div className="flex-1">
                                   <span className="block text-sm font-semibold text-slate-800 dark:text-slate-200">إظهار شعار المؤسسة في إيصالات الكاشير والتقارير المطبوعة</span>
                                   <span className="block text-xs text-slate-500 dark:text-slate-400">عند إلغائه يتم إخفاء اللوجو تماماً من الإيصال الحراري وتقارير الـ A4 لتقديم مظهر مخصص وبسيط.</span>
                                </div>
                             </label>
                          </div>
                       </div>

                      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                     <div>
                        <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm">مزامنة الإعدادات مع السحابة</h4>
                        <p className="text-slate-500 dark:text-slate-400 text-xs mt-1">احفظ اسم المؤسسة والشعار المرفوع في قاعدة البيانات السحابية لتحديثها لبقية المستخدمين فوراً.</p>
                     </div>
                     {userProfile?.role === 'admin' ? (
                        <button
                           type="button"
                           onClick={handleSaveCompanySettings}
                           disabled={isSavingSettings}
                           className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-3 rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 font-mono"
                        >
                           {isSavingSettings ? (
                              <>
                                 <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                                 <span>جاري المزامنة...</span>
                              </>
                           ) : (
                              <>
                                 <Check size={16} />
                                 <span>مزامنة وحفظ في السحاب</span>
                              </>
                           )}
                        </button>
                     ) : (
                        <div className="text-amber-600 bg-amber-50 dark:bg-amber-950/20 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border border-amber-200 dark:border-amber-900/30">
                           <ShieldAlert size={16} />
                           <span>متاح فقط لمدير النظام (Admin)</span>
                        </div>
                     )}
                  </div>

               </div>
               </div>
             </SectionCard>

             <SectionCard id="ui" icon={Monitor} bg="bg-purple-100" text="text-purple-600" title="المظهر" subtitle="حجم واجهة المستخدم، والتكبير، والوضع الليلي">
                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 print:bg-white flex flex-col gap-6">
                   <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                      <div>
                         <h4 className="font-semibold text-slate-800 dark:text-slate-200">وضع الألوان (Theme)</h4>
                         <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">اختر الوضع المفضل أو اتركه على وضع النظام.</p>
                      </div>
                      <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-2xl w-full sm:w-auto">
                        <button onClick={() => setTheme('light')} className={`flex-1 sm:w-24 py-2 px-3 rounded-xl text-sm font-semibold transition-all ${theme === 'light' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>فاتح</button>
                        <button onClick={() => setTheme('dark')} className={`flex-1 sm:w-24 py-2 px-3 rounded-xl text-sm font-semibold transition-all ${theme === 'dark' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>داكن</button>
                        <button onClick={() => setTheme('system')} className={`flex-1 sm:w-24 py-2 px-3 rounded-xl text-sm font-semibold transition-all ${theme === 'system' ? 'bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'}`}>نظام</button>
                      </div>
                   </div>

                   <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                      <div>
                         <h4 className="font-semibold text-slate-800 dark:text-slate-200">حجم عناصر الخزينة</h4>
                         <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">تكبير أو تصغير الأزرار والنصوص.</p>
                      </div>
                      <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-2xl w-full sm:w-auto shrink-0 justify-center">
                        <button onClick={() => setUiScale(Math.min(uiScale + 0.1, 1.5))} className="w-12 h-12 bg-white dark:bg-slate-900 print:bg-white rounded-xl shadow-sm border border-slate-100 dark:border-slate-800 font-medium text-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all w-full sm:w-12">+</button>
                        <span className="font-medium text-blue-600 w-12 text-center text-lg hidden sm:block" dir="ltr">{Math.round(uiScale * 100)}%</span>
                        <button onClick={() => setUiScale(Math.max(uiScale - 0.1, 0.7))} className="w-12 h-12 bg-white dark:bg-slate-900 print:bg-white rounded-xl shadow-sm border border-slate-100 dark:border-slate-800 font-medium text-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition-all w-full sm:w-12">-</button>
                        <button onClick={() => setUiScale(1)} className="px-4 h-12 bg-slate-200 dark:bg-slate-700 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-300 active:scale-95 transition-all ml-2 max-sm:w-full">افتراضي ({Math.round(uiScale * 100)}%)</button>
                      </div>
                   </div>
                </div>
             </SectionCard>

             <SectionCard id="print" icon={Printer} bg="bg-indigo-100" text="text-indigo-600" title="الطباعة الحرارية" subtitle="هوامش وإعدادات الطباعة">
                <div className="p-4 sm:p-6 bg-white dark:bg-slate-900 print:bg-white flex flex-col sm:flex-row items-center justify-between gap-6">
                   <div>
                      <h4 className="font-semibold text-slate-800 dark:text-slate-200">تعديل الهوامش (بالبيكسل)</h4>
                      <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">لتفادي قطع النصوص أثناء الطباعة الرول.</p>
                   </div>
                   <div className="grid grid-cols-3 gap-3 w-full sm:w-auto">
                     <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl flex flex-col items-center gap-2">
                       <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">أعلى</span>
                       <input type="number" min="0" max="100" value={thermalMargins.top} onChange={(e) => setThermalMargins({...thermalMargins, top: parseInt(e.target.value) || 0})} className="w-16 mx-auto text-center font-bold bg-white dark:bg-slate-900 print:bg-white border border-slate-100 dark:border-slate-800 focus:ring-2 focus:ring-blue-500 rounded-lg py-1.5 outline-none" dir="ltr" />
                     </div>
                     <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl flex flex-col items-center gap-2">
                       <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">يمين</span>
                       <input type="number" min="0" max="200" value={thermalMargins.right} onChange={(e) => setThermalMargins({...thermalMargins, right: parseInt(e.target.value) || 0})} className="w-16 mx-auto text-center font-bold bg-white dark:bg-slate-900 print:bg-white border border-slate-100 dark:border-slate-800 focus:ring-2 focus:ring-blue-500 rounded-lg py-1.5 outline-none" dir="ltr" />
                     </div>
                     <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-2xl flex flex-col items-center gap-2">
                       <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">يسار</span>
                       <input type="number" min="0" max="200" value={thermalMargins.left} onChange={(e) => setThermalMargins({...thermalMargins, left: parseInt(e.target.value) || 0})} className="w-16 mx-auto text-center font-bold bg-white dark:bg-slate-900 print:bg-white border border-slate-100 dark:border-slate-800 focus:ring-2 focus:ring-blue-500 rounded-lg py-1.5 outline-none" dir="ltr" />
                     </div>
                   </div>
                </div>
             </SectionCard>

             <SectionCard id="data" icon={Edit2} bg="bg-amber-100" text="text-amber-600" title="القوائم المنسدلة" subtitle="أسماء المصروفات والأشخاص">
                <SavedNamesManager savedNames={savedNames} addSavedName={addSavedName} removeSavedName={removeSavedName} />
             </SectionCard>

             {(userProfile?.role === "admin") && (
               <>
                 <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3 px-2 mt-8">الإدارة والصلاحيات</div>
                 <SectionCard id="branches" icon={Store} bg="bg-teal-100" text="text-teal-600" title="الشركات والفروع" subtitle="إدارة الشركات والفروع وأجهزة الكاشير">
                    <div className="bg-white dark:bg-slate-900 print:bg-white p-4 sm:p-6">
                      <div className="flex justify-end mb-4">
                        <button onClick={() => setShowAddBranchModal(true)} className="bg-blue-50 hover:bg-blue-100 text-blue-700 px-5 py-2.5 rounded-2xl font-bold transition-colors flex items-center gap-2 text-sm">
                          <Plus size={18} /> إضافة شركة / فرع جديد
                        </button>
                      </div>
                      <div className="flex flex-col gap-3">
                         {branches.map((b: any) => (
                            <div key={b.id} className="flex flex-col md:flex-row md:items-center gap-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/40 relative group">
                               <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div>
                                     <label className="block text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">اسم الشركة</label>
                                     <input 
                                        type="text" 
                                        value={b.companyName || ""} 
                                        placeholder="اسم الشركة (مثال: شركة الأمل)" 
                                        onChange={(e) => {
                                           handleUpdateBranch(b.id, b.name, e.target.value);
                                        }} 
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2 outline-none font-semibold text-slate-700 dark:text-slate-300 text-xs transition-all" 
                                     />
                                  </div>
                                  <div>
                                     <label className="block text-[10px] text-slate-400 dark:text-slate-500 font-bold mb-1">اسم الفرع / الجهاز</label>
                                     <input 
                                        type="text" 
                                        value={b.name} 
                                        placeholder="اسم الفرع (مثال: فرع الرياض)" 
                                        onChange={(e) => {
                                           handleUpdateBranch(b.id, e.target.value, b.companyName || "");
                                        }} 
                                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-blue-500 rounded-xl px-3 py-2 outline-none font-semibold text-slate-700 dark:text-slate-300 text-xs transition-all" 
                                     />
                                  </div>
                               </div>
                               
                               <button onClick={() => handleDeleteBranch(b.id)} className="absolute top-2 left-2 md:relative md:top-auto md:left-auto w-10 h-10 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors flex items-center justify-center max-md:bg-rose-50/50" title="حذف">
                                 <Trash2 size={18} />
                               </button>
                            </div>
                         ))}
                         {branches.length === 0 && (
                           <div className="text-center py-6 text-slate-500 dark:text-slate-400 font-medium bg-slate-50 dark:bg-slate-800/50 rounded-2xl">لا توجد شركات أو فروع مضافة.</div>
                         )}
                      </div>
                    </div>
                 </SectionCard>

                 <SectionCard id="users" icon={UserCog} bg="bg-emerald-100" text="text-emerald-600" title="المستخدمين" subtitle="إدارة الصلاحيات وحالة الحسابات">
                    <div className="bg-white dark:bg-slate-900 print:bg-white p-4 sm:p-6 overflow-x-auto">
                       <div className="flex flex-col gap-4 min-w-[500px]">
                          {adminUsers.map((u: any) => {
                             const statusClass = u.status === "active" ? "bg-emerald-100 text-emerald-800" : (u.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800");
                             return (
                             <div key={u.uid} className="flex flex-col sm:flex-row sm:items-center gap-4 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl">
                                <div className="sm:w-1/3 font-semibold text-slate-800 dark:text-slate-200 truncate" dir="ltr">{u.email}</div>
                                <div className="sm:w-1/4">
                                   <select value={u.role} onChange={(e) => handleUpdateUser(u.uid, { role: e.target.value })} className="bg-white dark:bg-slate-900 print:bg-white border-none text-slate-700 dark:text-slate-300 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 block w-full outline-none font-semibold py-2.5 px-3 shadow-sm cursor-pointer">
                                     <option value="cashier">كاشير</option>
                                     <option value="manager">مدير</option>
                                     <option value="admin">أدمن</option>
                                   </select>
                                </div>
                                <div className="sm:w-1/4">
                                   <select value={u.branchId || ""} onChange={(e) => handleUpdateUser(u.uid, { branchId: e.target.value || null })} className="bg-white dark:bg-slate-900 print:bg-white border-none text-slate-700 dark:text-slate-300 text-sm rounded-xl focus:ring-2 focus:ring-blue-500 block w-full outline-none font-semibold py-2.5 px-3 shadow-sm cursor-pointer">
                                     <option value="">-- كل الفروع --</option>
                                     {branches.map((b: any) => <option key={b.id} value={b.id}>{b.companyName ? `${b.companyName} - ${b.name}` : b.name}</option>)}
                                   </select>
                                </div>
                                <div className="sm:w-1/4">
                                   <select value={u.status} onChange={(e) => handleUpdateUser(u.uid, { status: e.target.value })} className={"text-sm rounded-xl block w-full outline-none font-semibold py-2.5 px-3 shadow-sm border-none focus:ring-2 transition-colors cursor-pointer " + statusClass}>
                                     <option value="pending">قيد الانتظار</option>
                                     <option value="active">نشط</option>
                                     <option value="suspended">موقوف</option>
                                   </select>
                                </div>
                             </div>
                             );
                          })}
                          {adminUsers.length === 0 && (
                             <div className="text-center py-6 text-slate-500 dark:text-slate-400 font-medium">لم يتم تسجيل أي مستخدمين.</div>
                          )}
                       </div>
                    </div>
                 </SectionCard>
               </>
             )}

             {(userProfile?.role === "admin" || userProfile?.role === "manager") && (
               <>
                 <div className="text-sm font-semibold text-slate-500 dark:text-slate-400 mb-3 px-2 mt-8">متقدم</div>
                 <SectionCard id="danger" icon={ShieldAlert} bg="bg-rose-100" text="text-rose-600" title="مسح السجلات" subtitle="إعادة ضبط تقارير التطبيق بالكامل">
                    <div className="bg-white dark:bg-slate-900 print:bg-white p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div>
                        <h4 className="font-semibold text-slate-800 dark:text-slate-200">بدء صفحة جديدة</h4>
                        <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">حذف جميع السجلات، الشفتات المحفوظة والأموال المعلقة من النظام.</p>
                      </div>
                      <button onClick={clearHistory} className="w-full sm:w-auto shrink-0 bg-white dark:bg-slate-900 print:bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 px-6 py-3 rounded-2xl font-bold transition-all shadow-sm flex items-center justify-center gap-2">
                        <Trash2 size={20} /> مسح جميع البيانات
                      </button>
                    </div>
                 </SectionCard>
               </>
             )}

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
