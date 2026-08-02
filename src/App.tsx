import React, { useState, useEffect, useRef, useDeferredValue, useMemo, Suspense } from 'react';
import { createPortal } from 'react-dom';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'motion/react';
import { Save, Printer, FilePlus, Plus, Trash2, Calculator, Wallet, ArrowDownRight, ArrowUpRight, AlertCircle, CheckCircle2, CreditCard, Receipt, Layers, Pin, Settings, Undo2, History, Eye, EyeOff, X, LogIn, LogOut, CalendarDays, Download, FileText, Image as ImageIcon, BookOpen, PlusCircle, RotateCcw, Copy, Search, Check, Edit2, BarChart3, TrendingUp, TrendingDown, ChevronUp, ChevronDown, ArrowRight, ChevronLeft, Database, Sparkles, Activity, PieChart as PieChartIcon, LineChart as LineChartIcon, UserCheck, User as UserIcon, Sun, Moon } from 'lucide-react';
import { auth, db } from './firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, onAuthStateChanged, User, signOut, signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, addDoc, getDocs, query, orderBy, updateDoc, where } from 'firebase/firestore';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, ComposedChart } from 'recharts';
import CalculatorWidget from './components/Calculator';
import { AttendanceSheet } from './components/AttendanceSheet';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import appLogo from './assets/images/app_logo_1785369448439.jpg';

import { SettingsModalComponent } from './components/SettingsModal';
import { AttachmentUploader } from './components/AttachmentUploader';
import { BankDepositsTracker } from './components/BankDepositsTracker';
import { DiscrepancyAuditView } from './components/DiscrepancyAuditView';
import { ShiftManagementModal } from './components/ShiftManagementModal';
import { DashboardCharts } from './components/DashboardCharts';
import { MultiBranchAnalytics } from './components/MultiBranchAnalytics';
import { LedgerAccountsManager, LedgerAccount } from './components/LedgerAccountsManager';
import { AuditLogViewer, AuditLogEntry } from './components/AuditLogViewer';
import { Clock, ShieldAlert, Building2, Coins } from 'lucide-react';

const safeLocalStorage = {
  getItem: (key: string) => { try { return window.localStorage.getItem(key); } catch(e) { return null; } },
  setItem: (key: string, value: string) => { try { window.localStorage.setItem(key, value); } catch(e) {} },
  removeItem: (key: string) => { try { window.localStorage.removeItem(key); } catch(e) {} }
};


type FundHistoryEntry = {
  id: string;
  date: string;
  amount: number;
  type: 'add' | 'sub' | 'init';
  note?: string;
};

type Transaction = { 
  id: string; 
  name: string; 
  amount: number; 
  isPinned?: boolean; 
  showInSummary?: boolean; 
  history?: FundHistoryEntry[];
  attachmentUrl?: string;
  attachmentName?: string;
  bankName?: string;
  status?: 'pending' | 'confirmed';
  referenceNo?: string;
  createdAt?: number;
};
type ArchivedFund = Transaction & { type: 'toUs' | 'byUs'; dateSettled: string };
type POSData = { id: string; name: string; sales: number; returns: number; networks: number[]; physicalCash?: number; isPinned?: boolean; invoiceCount?: number };

type UserRole = 'admin' | 'manager' | 'cashier';
type UserStatus = 'pending' | 'active' | 'suspended';

export type UserProfile = {
  uid: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  branchId: string | null;
  createdAt: number;
};

export type Branch = {
  id: string;
  name: string;
  companyName?: string;
  createdAt: number;
  deleted?: boolean;
};

type AppState = {
  date: string;
  openingCash?: number;
  maxVarianceThreshold?: number;
  previousBalance: number;
  posData: POSData[];
  expenseRefunds: Transaction[];
  companyPayments: Transaction[];
  expenses: Transaction[];
  customerTransfers: Transaction[];
  pendingFundsOwedToUs: Transaction[]; 
  pendingFundsOwedByUs: Transaction[]; 
  archivedPendingFunds: ArchivedFund[];
  cashDeposits: Transaction[];
  cashDenominations: { [key: string]: number };
  customCashAmounts: Transaction[];
  savedNames: {
    expenseRefunds: string[];
    companyPayments: string[];
    expenses: string[];
    customerTransfers: string[];
    pendingFundsOwedToUs: string[];
    pendingFundsOwedByUs: string[];
    cashDeposits: string[];
    customCashAmounts: string[];
    posData: string[];
  };
  historicalMonths?: { monthYear: string, netSales: number }[];
  historicalSales?: {
    id: string;
    type: string;
    dateStr: string;
    netSales: number;
  }[];
  auditLogs?: AuditLogEntry[];
  ledgerAccounts?: LedgerAccount[];
};

const generateId = () => Math.random().toString(36).substr(2, 9);

const defaultPOS: POSData[] = [
  { id: generateId(), name: 'نقطة بيع 501', sales: 0, returns: 0, networks: [] },
  { id: generateId(), name: 'نقطة بيع 502', sales: 0, returns: 0, networks: [] },
  { id: generateId(), name: 'نقطة بيع 500', sales: 0, returns: 0, networks: [] },
];

const defaultDenominations = {
  '500': 0, '200': 0, '100': 0, '50': 0, '20': 0, '10': 0, '5': 0, '1': 0
};

const getInitialState = (): AppState => ({
  date: new Date().toLocaleDateString('en-GB'),
  openingCash: 0,
  maxVarianceThreshold: 50,
  previousBalance: 0,
  posData: defaultPOS,
  expenseRefunds: [],
  companyPayments: [],
  expenses: [],
  customerTransfers: [],
  pendingFundsOwedToUs: [{ id: generateId(), name: 'رصيد مستخدم 19 (نقطة 500)', amount: 0, isPinned: true }],
  pendingFundsOwedByUs: [],
  archivedPendingFunds: [],
  cashDeposits: [],
  cashDenominations: { ...defaultDenominations },
  customCashAmounts: [],
  savedNames: {
    expenseRefunds: ['مردود مصروف صيانة', 'مردود عهدة'],
    companyPayments: [],
    expenses: ['خصم خارج الفاتورة', 'صيانة', 'رواتب', 'نثريات', 'بوفيه', 'كهرباء'],
    customerTransfers: [],
    pendingFundsOwedToUs: ['رصيد مستخدم 19 (نقطة 500)', 'سلفة موظف'],
    pendingFundsOwedByUs: ['مبلغ زائد لعميل'],
    cashDeposits: [],
    customCashAmounts: ['رزمة 50', 'رزمة 100', 'مبلغ معدود مسبقاً'],
    posData: [],
  },
  historicalMonths: [],
  historicalSales: [],
  auditLogs: [],
  ledgerAccounts: []
});

const round2 = (num: number) => Math.round(num * 100) / 100;
const sumTransactions = (arr: Transaction[]) => round2((arr || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0));
const sumNetworks = (networks: number[]) => round2(networks.reduce((sum, val) => sum + (Number(val) || 0), 0));

const getSummary = (s: AppState) => {
  const safePosData = s.posData || [];
  const safeExpenses = s.expenses || [];
  const openingCash = Number(s.openingCash) || 0;
  
  const totalSales = round2(safePosData.reduce((sum, item) => sum + (Number(item.sales) || 0), 0));
  const totalReturns = round2(safePosData.reduce((sum, item) => sum + (Number(item.returns) || 0), 0));
  const netSales = round2(totalSales - totalReturns);
  const totalExpenseRefunds = sumTransactions(s.expenseRefunds);
  const totalCashIn = round2(netSales + totalExpenseRefunds);

  const totalNetworks = round2(safePosData.reduce((sum, item) => sum + sumNetworks(item.networks || []), 0));
  const totalCustomerTransfers = sumTransactions(s.customerTransfers);
  const totalCompanyPayments = sumTransactions(s.companyPayments);
  
  const separatedExpenses = safeExpenses.filter(e => e.showInSummary && e.amount > 0);
  const separatedExpensesTotal = sumTransactions(separatedExpenses);
  const generalExpensesTotal = sumTransactions(safeExpenses.filter(e => !e.showInSummary));
  const totalExpenses = round2(generalExpensesTotal + separatedExpensesTotal);
  
  const totalCashDeposits = sumTransactions(s.cashDeposits);
  const totalCashOut = round2(totalNetworks + totalCustomerTransfers + totalCompanyPayments + totalExpenses + totalCashDeposits);

  const expectedCash = round2(openingCash + (s.previousBalance || 0) + totalCashIn - totalCashOut);

  const physicalDenominations = round2(Object.entries(s.cashDenominations || {}).reduce((sum, [denom, count]) => sum + (Number(denom) * (Number(count) || 0)), 0));
  const physicalCustomCash = sumTransactions(s.customCashAmounts);
  const physicalCash = round2(physicalDenominations + physicalCustomCash);
  
  const totalPendingOwedToUs = sumTransactions(s.pendingFundsOwedToUs);
  const totalPendingOwedByUs = sumTransactions(s.pendingFundsOwedByUs);

  const actualCash = round2(physicalCash + totalPendingOwedToUs - totalPendingOwedByUs);
  const difference = round2(actualCash - expectedCash);
  const totalInvoices = safePosData.reduce((sum, item) => sum + (Number(item.invoiceCount) || 0), 0);

  return {
    openingCash,
    totalSales, totalReturns, netSales, totalExpenseRefunds, totalCashIn,
    totalNetworks, totalCustomerTransfers, totalCompanyPayments,
    separatedExpenses, separatedExpensesTotal, generalExpensesTotal, totalExpenses, totalCashDeposits, totalCashOut,
    expectedCash, physicalDenominations, physicalCustomCash, physicalCash,
    totalPendingOwedToUs, totalPendingOwedByUs, actualCash, difference,
    totalInvoices
  };
};

type DailySnapshot = {
  id: string;
  timestamp: number;
  state: AppState;
  summary: ReturnType<typeof getSummary>;
};

const formatNum = (num: number) => num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DailyPrintView = ({ companyName, state, summary, formatNum, isPdfMode = false, id, printFormat = 'a4', thermalMargins = { right: 24, left: 24, top: 0 }, isPreviewMode = false }: any) => {
  const printLogo = safeLocalStorage.getItem('smart_safe_print_logo') || safeLocalStorage.getItem('smart_safe_app_logo') || '';
  if (printFormat === 'thermal') {
    return (
      <div id={id} dir="rtl" className={`${isPreviewMode ? 'flex flex-col bg-white dark:bg-slate-900 print:bg-white' : 'hidden print:flex print:flex-col print:bg-white dark:bg-slate-900 print:bg-white'} rtl text-black dark:text-white print:text-black font-sans box-border ${isPreviewMode && 'rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700'}`} style={{ width: '100%', margin: 0, padding: `${thermalMargins.top}px ${thermalMargins.left}px 10px ${thermalMargins.right}px`, fontSize: '20px', lineHeight: '1.6' }}>
        {!isPreviewMode && <style dangerouslySetInnerHTML={{__html: `
          @media print {
            @page { margin: 0; padding: 0; size: 79mm auto; }
            body { margin: 0; padding: 0; background: white; width: 100%; box-sizing: border-box; }
            * { box-shadow: none !important; box-sizing: border-box !important; }
          }
        `}} />}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '15px', borderBottom: '2px dashed #000', paddingBottom: '10px' }}>
          <div style={{ flex: 1, textAlign: 'right', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {printLogo && (
              <img src={printLogo} alt="Logo" style={{ height: '35px', width: 'auto', objectFit: 'contain' }} referrerPolicy="no-referrer" />
            )}
            <div>
              <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: '0', color: '#000' }}>{companyName}</h2>
            </div>
          </div>
          <div style={{ flex: 1.5, textAlign: 'center' }}>
            <h1 style={{ fontSize: '20px', fontWeight: 'bold', margin: '0' }}>تقرير التقفيل اليومي</h1>
          </div>
          <div style={{ flex: 1, textAlign: 'left', fontSize: '14px', fontWeight: 'bold', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
            <div><span dir="ltr">{state.date}</span></div>
            <div><span dir="ltr">{new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</span></div>
          </div>
        </div>

        <div style={{ fontWeight: 'bold', borderBottom: '2px dashed #000', marginBottom: '10px', paddingBottom: '5px', fontSize: '20px' }}>ملخص الوارد والمنصرف</div>
        <table style={{ width: '100%', marginBottom: '25px', borderCollapse: 'collapse', fontSize: '20px' }}>
          <tbody>
            <tr>
              <td style={{ padding: '8px 0' }}>رصيد أول المدة</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: 'bold' }} dir="ltr">{formatNum(state.previousBalance)}</td>
            </tr>
            <tr>
              <td style={{ padding: '8px 0' }}>+ إجمالي الإيرادات</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: 'bold' }} dir="ltr">{formatNum(summary.totalCashIn)}</td>
            </tr>
            <tr style={{ fontSize: '18px' }}>
              <td colSpan={2} style={{ padding: '6px 0 12px 10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>صافي المبيعات</span><span dir="ltr">{formatNum(summary.netSales)}</span></div>
                {summary.totalExpenseRefunds > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>مردود مصروفات</span><span dir="ltr">{formatNum(summary.totalExpenseRefunds)}</span></div>}
              </td>
            </tr>
            <tr style={{ borderTop: '2px dashed #000' }}>
              <td style={{ padding: '10px 0 8px 0' }}>- إجمالي المخصومات</td>
              <td style={{ padding: '10px 0 8px 0', textAlign: 'left', fontWeight: 'bold' }} dir="ltr">{formatNum(summary.totalCashOut)}</td>
            </tr>
            <tr style={{ fontSize: '18px' }}>
              <td colSpan={2} style={{ padding: '8px 0 12px 10px' }}>
                {summary.totalNetworks > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>الشبكات</span><span dir="ltr">{formatNum(summary.totalNetworks)}</span></div>}
                {summary.totalCustomerTransfers > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>تحويلات عملاء</span><span dir="ltr">{formatNum(summary.totalCustomerTransfers)}</span></div>}
                {summary.totalCompanyPayments > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>شركات وموردين</span><span dir="ltr">{formatNum(summary.totalCompanyPayments)}</span></div>}
                {summary.generalExpensesTotal > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>مصروفات عامة</span><span dir="ltr">{formatNum(summary.generalExpensesTotal)}</span></div>}
                {summary.totalCashDeposits > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>إيداعات بنكية</span><span dir="ltr">{formatNum(summary.totalCashDeposits)}</span></div>}
                {summary.separatedExpenses.map((exp: any) => (
                  <div key={exp.id} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}><span>{exp.name || 'محدد'}</span><span dir="ltr">{formatNum(exp.amount)}</span></div>
                ))}
              </td>
            </tr>
            <tr style={{ borderTop: '2px solid #000', borderBottom: '2px solid #000' }}>
              <td style={{ padding: '14px 0', fontWeight: 'bold', fontSize: '26px' }}>الرصيد الدفتري</td>
              <td style={{ padding: '14px 0', textAlign: 'left', fontWeight: 'bold', fontSize: '26px' }} dir="ltr">{formatNum(summary.expectedCash)}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ fontWeight: 'bold', borderBottom: '2px solid #000', marginBottom: '10px', paddingBottom: '5px', fontSize: '24px' }}>الجرد الفعلي</div>
        <table style={{ width: '100%', marginBottom: '25px', borderCollapse: 'collapse', fontSize: '20px' }}>
          <tbody>
            <tr>
              <td style={{ padding: '8px 0' }}>النقدية الفعلية</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: 'bold' }} dir="ltr">{formatNum(summary.physicalCash)}</td>
            </tr>
            <tr>
              <td style={{ padding: '8px 0' }}>+ معلقة لنا</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: 'bold' }} dir="ltr">{formatNum(summary.totalPendingOwedToUs)}</td>
            </tr>
            <tr>
              <td style={{ padding: '8px 0' }}>- معلقة علينا</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: 'bold' }} dir="ltr">{formatNum(summary.totalPendingOwedByUs)}</td>
            </tr>
            <tr style={{ borderTop: '2px solid #000', borderBottom: '2px solid #000' }}>
              <td style={{ padding: '14px 0', fontWeight: 'bold', fontSize: '26px' }}>الصافي الفعلي</td>
              <td style={{ padding: '14px 0', textAlign: 'left', fontWeight: 'bold', fontSize: '26px' }} dir="ltr">{formatNum(summary.actualCash)}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ textAlign: 'center', marginTop: '25px', marginBottom: '15px' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', padding: '12px', border: '3px dashed #000', borderRadius: '8px' }}>
            {summary.difference === 0 ? 'الخزينة مطابقة تماماً' : summary.difference > 0 ? `النتيجة: زيادة ${formatNum(Math.abs(summary.difference))}` : `النتيجة: عجز ${formatNum(Math.abs(summary.difference))}`}
          </div>
        </div>
        
        <div style={{ marginTop: '45px', textAlign: 'center' }}>
          <div style={{ fontSize: '18px', fontWeight: 'bold' }}>توقيع الكاشير / المسؤول</div>
          <div style={{ marginTop: '40px', borderBottom: '2px dashed #000', margin: '40px 30px 0 30px' }}></div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '30px', fontSize: '18px', paddingBottom: '20px', fontWeight: 'bold' }}>-- تمت التسوية بنجاح --</div>
      </div>
    );
  }

  return (
    <div id={id} dir="rtl" className={isPdfMode ? "rtl p-8 bg-white dark:bg-slate-900 print:bg-white text-black dark:text-white print:text-black font-sans w-[800px]" : "hidden print:block rtl p-8 w-full print:bg-white dark:bg-slate-900 print:bg-white text-black dark:text-white print:text-black font-sans"}>
    <div className="flex justify-between items-start mb-4 pb-3 border-b-2 border-gray-300">
      <div className="flex-1 text-right flex items-center gap-3">
        {printLogo && (
          <img src={printLogo} alt="Logo" className="h-12 w-auto object-contain shrink-0" referrerPolicy="no-referrer" />
        )}
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white print:text-black">{companyName}</h2>
        </div>
      </div>
      <div className="flex-1 text-center">
        <h1 className="text-2xl font-black text-slate-900 dark:text-white print:text-black">تقرير التقفيل اليومي</h1>
      </div>
      <div className="flex-1 text-left flex flex-col items-end gap-1">
        <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">التاريخ: <span dir="ltr" className="font-mono">{state.date}</span></p>
        <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">الوقت: <span dir="ltr" className="font-mono">{new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</span></p>
      </div>
    </div>
    
    <div className="mb-6">
      <h2 className="text-2xl font-bold bg-slate-50 dark:bg-slate-800/50 p-2 mb-4 border-r-4 border-slate-900">ملخص الوارد والمنصرف</h2>
      <table className="w-full text-right border-collapse text-lg border border-gray-300">
        <tbody>
          <tr className="border-b border-gray-300">
            <td className="py-3 px-4 font-bold bg-slate-50 dark:bg-slate-800/50/50/50 w-2/3">رصيد أول المدة</td>
            <td className="py-3 px-4 font-bold" dir="ltr">{formatNum(state.previousBalance)}</td>
          </tr>
          <tr className="border-b border-gray-300">
            <td className="py-3 px-4 font-bold bg-emerald-50 text-emerald-800 w-2/3">+ إجمالي الإيرادات (الوارد)</td>
            <td className="py-3 px-4 font-bold text-emerald-800" dir="ltr">{formatNum(summary.totalCashIn)}</td>
          </tr>
          <tr>
            <td colSpan={2} className="py-2 px-8 text-base text-gray-700">
              <div className="flex justify-between border-b border-gray-100 py-1"><span>صافي المبيعات</span><span dir="ltr">{formatNum(summary.netSales)}</span></div>
              {summary.totalExpenseRefunds > 0 && <div className="flex justify-between py-1"><span>مردود مصروفات</span><span dir="ltr">{formatNum(summary.totalExpenseRefunds)}</span></div>}
            </td>
          </tr>
          <tr className="border-b border-gray-300 border-t-2">
            <td className="py-3 px-4 font-bold bg-rose-50 text-rose-800 w-2/3">- إجمالي المخصومات (المنصرف)</td>
            <td className="py-3 px-4 font-bold text-rose-800" dir="ltr">{formatNum(summary.totalCashOut)}</td>
          </tr>
          <tr>
            <td colSpan={2} className="py-2 px-8 text-base text-gray-700">
              {summary.totalNetworks > 0 && <div className="flex justify-between border-b border-gray-100 py-1"><span>الشبكات</span><span dir="ltr">{formatNum(summary.totalNetworks)}</span></div>}
              {summary.totalCustomerTransfers > 0 && <div className="flex justify-between border-b border-gray-100 py-1"><span>تحويلات العملاء</span><span dir="ltr">{formatNum(summary.totalCustomerTransfers)}</span></div>}
              {summary.totalCompanyPayments > 0 && <div className="flex justify-between border-b border-gray-100 py-1"><span>سداد شركات وموردين</span><span dir="ltr">{formatNum(summary.totalCompanyPayments)}</span></div>}
              {summary.generalExpensesTotal > 0 && <div className="flex justify-between border-b border-gray-100 py-1"><span>مصروفات عامة</span><span dir="ltr">{formatNum(summary.generalExpensesTotal)}</span></div>}
              {summary.totalCashDeposits > 0 && <div className="flex justify-between border-b border-gray-100 py-1"><span>إيداعات بنكية</span><span dir="ltr">{formatNum(summary.totalCashDeposits)}</span></div>}
              {summary.separatedExpenses.map((exp: any) => (
                <div key={exp.id} className="flex justify-between py-1"><span>{exp.name || 'مصروف محدد'}</span><span dir="ltr">{formatNum(exp.amount)}</span></div>
              ))}
            </td>
          </tr>
          <tr className="border-t-2 border-gray-800 bg-slate-50 dark:bg-slate-800/50">
            <td className="py-4 px-4 font-black w-2/3">الرصيد الدفتري (المتوقع)</td>
            <td className="py-4 px-4 font-black font-mono" dir="ltr">{formatNum(summary.expectedCash)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div className="mb-6 break-inside-avoid">
      <h2 className="text-2xl font-bold bg-slate-50 dark:bg-slate-800/50 p-2 mb-4 border-r-4 border-indigo-600">الجرد الفعلي</h2>
      <table className="w-full text-right border-collapse text-lg border border-gray-300">
        <tbody>
          <tr className="border-b border-gray-300">
            <td className="py-3 px-4 font-bold bg-slate-50 dark:bg-slate-800/50/50/50 w-2/3">النقدية الفعلية (الجرد)</td>
            <td className="py-3 px-4 font-bold" dir="ltr">{formatNum(summary.physicalCash)}</td>
          </tr>
          <tr className="border-b border-gray-300">
            <td className="py-3 px-4 font-bold text-amber-700 bg-amber-50 w-2/3">+ أموال معلقة لنا</td>
            <td className="py-3 px-4 font-bold text-amber-700" dir="ltr">{formatNum(summary.totalPendingOwedToUs)}</td>
          </tr>
          <tr className="border-b border-gray-300">
            <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300 w-2/3">- أموال معلقة علينا</td>
            <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300" dir="ltr">{formatNum(summary.totalPendingOwedByUs)}</td>
          </tr>
          <tr className="border-t-2 border-gray-800 bg-slate-50 dark:bg-slate-800/50">
            <td className="py-4 px-4 font-black w-2/3">الرصيد الفعلي (الصافي)</td>
            <td className="py-4 px-4 font-black font-mono text-indigo-700" dir="ltr">{formatNum(summary.actualCash)}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div className={`p-6 mt-8 rounded-[4px] border-4 text-center font-black text-2xl ${summary.difference === 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : summary.difference > 0 ? 'bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
      {summary.difference === 0 ? 'الخزينة مطابقة تماماً' : summary.difference > 0 ? `يوجد زيادة: ${formatNum(Math.abs(summary.difference))}` : `يوجد عجز: ${formatNum(Math.abs(summary.difference))}`}
    </div>
  </div>
  );
};

const PosPrintView = ({ companyName, pos, summary, formatNum, date, printFormat = 'a4', thermalMargins = { right: 24, left: 24, top: 0 }, isPreviewMode = false }: any) => {
  const printLogo = safeLocalStorage.getItem('smart_safe_print_logo') || safeLocalStorage.getItem('smart_safe_app_logo') || '';
  const net = pos.sales - pos.returns;
  const networksTotal = pos.networks.reduce((a: number, b: any) => a + (typeof b === 'number' ? b : b.amount || 0), 0);
  const diff = (pos.physicalCash !== undefined ? pos.physicalCash : 0) - (net - networksTotal);
  
  if (printFormat === 'thermal') {
    return (
      <div dir="rtl" className={`${isPreviewMode ? 'flex flex-col bg-white dark:bg-slate-900 print:bg-white' : 'hidden print:flex print:flex-col print:bg-white dark:bg-slate-900 print:bg-white'} rtl text-black print:text-black font-mono box-border ${isPreviewMode && 'rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 p-6'}`} style={{ width: '100%', maxWidth: isPreviewMode ? '400px' : '79mm', margin: isPreviewMode ? '0 auto' : '0', padding: `${thermalMargins.top + 15}px ${thermalMargins.left + 15}px 25px ${thermalMargins.right + 15}px`, fontSize: '15px', lineHeight: '1.5', fontFamily: 'Courier New, Courier, monospace' }}>
        {!isPreviewMode && <style dangerouslySetInnerHTML={{__html: `
          @media print {
            @page { margin: 0; padding: 0; size: 79mm auto; }
            body { margin: 0; padding: 0; background: white; width: 100%; box-sizing: border-box; }
            * { box-shadow: none !important; box-sizing: border-box !important; color: #000 !important; }
          }
        `}} />}
        
        {/* Header Block */}
        <div style={{ textAlign: 'center', marginBottom: '15px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            {printLogo && (
              <img src={printLogo} alt="Logo" style={{ height: '35px', width: 'auto', objectFit: 'contain' }} referrerPolicy="no-referrer" />
            )}
            <h2 style={{ fontSize: '18px', fontWeight: '900', margin: '0', letterSpacing: '0.5px' }}>{companyName || 'مؤسستنا التجارية'}</h2>
          </div>
          <div style={{ borderBottom: '1px double #000', margin: '4px auto 8px auto', width: '80%' }}></div>
          <h1 style={{ fontSize: '16px', fontWeight: 'bold', margin: '0 0 6px 0', background: '#000', color: '#fff', padding: '3px 8px', display: 'inline-block', borderRadius: '2px' }}>تسوية {pos.name || 'وردية البيع'}</h1>
          <div style={{ fontSize: '12px', color: '#333', marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>التاريخ:</span>
              <span style={{ fontWeight: 'bold' }}>{date || summary?.date || new Date().toLocaleDateString('en-GB')}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>الوقت:</span>
              <span style={{ fontWeight: 'bold' }}>{new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit', hour12: true})}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>المعرف:</span>
              <span style={{ fontWeight: 'bold', fontFamily: 'monospace' }}>{pos.id.slice(0, 6).toUpperCase()}</span>
            </div>
          </div>
        </div>

        {/* Decorative Separator */}
        <div style={{ borderTop: '2px dashed #000', margin: '12px 0 16px 0' }}></div>

        {/* Sales & Financials Table */}
        <table style={{ width: '100%', marginBottom: '15px', borderCollapse: 'collapse', fontSize: '14px' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #000' }}>
              <th style={{ textAlign: 'right', paddingBottom: '6px', fontWeight: '900', fontSize: '15px' }}>البيان</th>
              <th style={{ textAlign: 'left', paddingBottom: '6px', fontWeight: '900', fontSize: '15px' }}>المبلغ</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '8px 0', color: '#000', fontWeight: '800' }}>إجمالي المبيعات (+)</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: '900', fontSize: '16px', fontFamily: 'monospace' }} dir="ltr">{formatNum(pos.sales)}</td>
            </tr>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '8px 0', color: '#000', fontWeight: '800' }}>إجمالي المرتجعات (-)</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: '900', fontSize: '16px', fontFamily: 'monospace' }} dir="ltr">{formatNum(pos.returns)}</td>
            </tr>
            <tr style={{ borderTop: '2px solid #000', borderBottom: '2px solid #000', backgroundColor: '#f5f5f5' }}>
              <td style={{ padding: '10px 0', fontSize: '16px', fontWeight: '900' }}>صافي مبيعات الوردية</td>
              <td style={{ padding: '10px 0', textAlign: 'left', fontSize: '18px', fontWeight: '900', fontFamily: 'monospace' }} dir="ltr">{formatNum(net)}</td>
            </tr>
            <tr style={{ borderBottom: '1px solid #ccc' }}>
              <td style={{ padding: '8px 0', color: '#000', fontWeight: '800' }}>خصم مبيعات الشبكة (-)</td>
              <td style={{ padding: '8px 0', textAlign: 'left', fontWeight: '900', fontSize: '16px', fontFamily: 'monospace' }} dir="ltr">{formatNum(networksTotal)}</td>
            </tr>
            {pos.networks?.length > 0 && (
              <tr>
                <td colSpan={2} style={{ padding: '6px 0 10px 0' }}>
                  <div style={{ border: '1.5px solid #000', padding: '8px', borderRadius: '4px', backgroundColor: '#fcfcfc' }}>
                    <div style={{ fontWeight: '900', fontSize: '13px', borderBottom: '1px solid #000', paddingBottom: '4px', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                      <span>💳 تفاصيل مبيعات الشبكة (الكروت/مدى):</span>
                      <span dir="ltr" style={{ fontWeight: '900' }}>({pos.networks.length} عملية)</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {pos.networks.map((n: any, idx: number) => {
                        const amt = typeof n === 'number' ? n : n.amount || 0;
                        const label = typeof n === 'object' && n.name ? n.name : `عملية شبكة #${idx + 1}`;
                        return (
                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: '900' }}>
                            <span>• {label}:</span>
                            <span dir="ltr" style={{ fontWeight: '900', fontFamily: 'monospace' }}>{formatNum(amt)}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ borderTop: '1px dashed #000', marginTop: '6px', paddingTop: '4px', display: 'flex', justifyContent: 'space-between', fontSize: '14px', fontWeight: '900' }}>
                      <span>إجمالي الشبكة:</span>
                      <span dir="ltr" style={{ fontWeight: '900', fontFamily: 'monospace' }}>{formatNum(networksTotal)}</span>
                    </div>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Expected Cash Drawer */}
        <div style={{ border: '2px solid #000', padding: '12px', textAlign: 'center', margin: '15px 0', borderRadius: '4px', backgroundColor: '#f9f9f9' }}>
          <div style={{ fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '4px' }}>المطلوب كاش في الدرج (دفترياً)</div>
          <div style={{ fontSize: '28px', fontWeight: '900', letterSpacing: '-0.5px' }} dir="ltr">{formatNum(net - networksTotal)}</div>
        </div>

        {/* Physical Audit Verification */}
        {pos.physicalCash !== undefined && (
          <div style={{ textAlign: 'center', marginTop: '15px' }}>
            <div style={{ fontSize: '13px', color: '#000', fontWeight: '800' }}>الكاش الفعلي بالدرج (جرد):</div>
            <div style={{ fontSize: '24px', fontWeight: '900', margin: '4px 0 12px 0', fontFamily: 'monospace' }} dir="ltr">{formatNum(pos.physicalCash)}</div>
            
            {/* Discrepancy Status Box */}
            <div style={{ 
              fontSize: '15px', 
              fontWeight: '900', 
              padding: '10px 6px', 
              border: '2px dashed #000', 
              borderRadius: '4px',
              backgroundColor: diff === 0 ? '#fff' : '#f5f5f5'
            }}>
              {diff === 0 ? (
                <span style={{ fontWeight: '900' }}>✓ الدرج مطابق تماماً</span>
              ) : diff > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontWeight: '900' }}>⚠ يوجد زيادة في الدرج</span>
                  <span style={{ fontSize: '20px', fontWeight: '900', fontFamily: 'monospace' }} dir="ltr">+{formatNum(Math.abs(diff))}</span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontWeight: '900' }}>❌ يوجد عجز في الدرج</span>
                  <span style={{ fontSize: '20px', fontWeight: '900', fontFamily: 'monospace' }} dir="ltr">-{formatNum(Math.abs(diff))}</span>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Tearing Mark */}
        <div style={{ borderTop: '2px dashed #000', margin: '20px 0' }}></div>

        {/* Signatures Area */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', fontSize: '12px' }}>
          <div style={{ width: '45%', textAlign: 'center' }}>
            <span style={{ fontWeight: 'bold', display: 'block', marginBottom: '25px' }}>توقيع الكاشير</span>
            <div style={{ borderBottom: '1px dotted #000', width: '100%' }}></div>
          </div>
          <div style={{ width: '45%', textAlign: 'center' }}>
            <span style={{ fontWeight: 'bold', display: 'block', marginBottom: '25px' }}>توقيع المشرف</span>
            <div style={{ borderBottom: '1px dotted #000', width: '100%' }}></div>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '30px', fontSize: '11px', fontWeight: 'bold', color: '#555' }}>
          <div>{companyName || 'مؤسستنا التجارية'}</div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="hidden print:block rtl p-8 w-[800px] print:w-full print:bg-white dark:bg-slate-900 print:bg-white text-black dark:text-white print:text-black font-sans mx-auto">
      <div className="flex justify-between items-start mb-4 pb-3 border-b-2 border-gray-300">
        <div className="flex-1 text-right flex items-center gap-3">
          {printLogo && (
            <img src={printLogo} alt="Logo" className="h-10 w-auto object-contain shrink-0" referrerPolicy="no-referrer" />
          )}
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white print:text-black">{companyName}</h2>
          </div>
        </div>
        <div className="flex-[2] text-center">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white print:text-black border-2 border-slate-900 dark:border-white print:border-slate-800 inline-block px-5 py-1.5 rounded-[4px] shadow-[2px_2px_0_0_rgba(17,24,39,1)] dark:shadow-[2px_2px_0_0_rgba(255,255,255,1)] print:shadow-[2px_2px_0_0_rgba(17,24,39,1)]">
            تسوية نقطة بيع: {pos.name || 'بدون اسم'}
          </h1>
        </div>
        <div className="flex-1 text-left flex flex-col items-end gap-1">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">التاريخ: <span dir="ltr" className="font-mono">{date || summary?.date || new Date().toLocaleDateString('en-GB')}</span></p>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">الطباعة: <span dir="ltr" className="font-mono">{new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</span></p>
        </div>
      </div>
      
      <table className="w-full text-right border-collapse text-xl border-2 border-gray-400 mb-8 rounded-[4px] overflow-hidden shadow-sm">
        <tbody>
          <tr className="border-b-2 border-gray-300">
            <td className="py-4 px-6 font-bold bg-slate-50 dark:bg-slate-800/50/50 align-middle w-2/3">إجمالي المبيعات</td>
            <td className="py-4 px-6 font-black font-mono text-2xl border-r-2 border-gray-300 bg-white dark:bg-slate-900 print:bg-white" dir="ltr">{formatNum(pos.sales)}</td>
          </tr>
          <tr className="border-b-2 border-gray-300">
            <td className="py-4 px-6 font-bold text-rose-800 bg-rose-50 align-middle w-2/3">المرتجعات (تخصم)</td>
            <td className="py-4 px-6 font-black font-mono text-2xl text-rose-700 border-r-2 border-gray-300 bg-white dark:bg-slate-900 print:bg-white" dir="ltr">{formatNum(pos.returns)}</td>
          </tr>
          <tr className="border-b-2 border-gray-400">
            <td className="py-4 px-6 font-black bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 align-middle w-2/3">صافي المبيعات</td>
            <td className="py-4 px-6 font-black font-mono text-2xl border-r-2 border-gray-400 bg-white dark:bg-slate-900 print:bg-white text-slate-800 dark:text-slate-200" dir="ltr">{formatNum(net)}</td>
          </tr>
          <tr className="border-b-2 border-gray-300">
            <td className="py-4 px-6 font-bold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800/80 align-middle w-2/3 break-words relative">
              <span className="block mb-1">إجمالي الشبكات (تخصم)</span>
              {pos.networks?.length > 0 && (
                <span className="text-[15px] font-normal text-slate-900 dark:text-white tracking-tight block bg-slate-100 dark:bg-slate-800/50 px-2 py-1 rounded inline-block mt-1">
                  ( {pos.networks.map((n: number) => formatNum(n)).join(' + ')} )
                </span>
              )}
            </td>
            <td className="py-4 px-6 font-black font-mono text-2xl text-slate-800 dark:text-slate-200 font-bold border-r-2 border-gray-300 bg-white dark:bg-slate-900 print:bg-white align-middle" dir="ltr">{formatNum(networksTotal)}</td>
          </tr>
          <tr className="border-b-[3px] border-slate-800 bg-amber-50">
            <td className="py-5 px-6 font-black text-amber-900 align-middle w-2/3 text-2xl">المطلوب كاش في الدرج</td>
            <td className="py-5 px-6 font-black font-mono text-3xl text-indigo-800 border-r-2 border-slate-800 bg-amber-50/50" dir="ltr">{formatNum(net - networksTotal)}</td>
          </tr>
          {pos.physicalCash !== undefined && (
            <tr className="border-b-0 border-gray-300">
              <td className="py-4 px-6 font-bold text-emerald-900 bg-emerald-100 align-middle w-2/3 text-xl">الكاش الفعلي الموجود بالدرج</td>
              <td className="py-4 px-6 font-black font-mono text-2xl text-emerald-800 border-r-2 border-gray-300 bg-emerald-50/30" dir="ltr">{formatNum(pos.physicalCash)}</td>
            </tr>
          )}
        </tbody>
      </table>
      {pos.physicalCash !== undefined && (
        <div className={`p-8 mt-8 rounded-[4px] border-4 text-center ${diff === 0 ? 'bg-emerald-50 border-emerald-400' : diff > 0 ? 'bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-600' : 'bg-rose-50 border-rose-400'}`}>
          <p className="text-xl font-bold mb-2 text-gray-600">نتيجة جرد الدرج الفعلي</p>
          <div className={`font-black text-4xl tracking-tight ${diff === 0 ? 'text-emerald-800' : diff > 0 ? 'text-slate-900 dark:text-white' : 'text-rose-800'}`}>
            {diff === 0 ? 'الدرج مطابق تماماً (لا عجز ولا زيادة)' : diff > 0 ? `يوجد زيادة: ${formatNum(Math.abs(diff))}` : `يوجد عجز: ${formatNum(Math.abs(diff))}`}
          </div>
          {diff !== 0 && (
             <p className={`mt-3 font-bold ${diff > 0 ? 'text-slate-900 dark:text-white tracking-tight' : 'text-rose-600'}`}>
               يرجى المراجعة والتسوية مع القسم المختص.
             </p>
          )}
        </div>
      )}
    </div>
  );
};

const CashAuditPrintView = ({ companyName, state, summary, formatNum, shiftInfo, printFormat = 'a4', thermalMargins = { right: 24, left: 24, top: 0 }, isPreviewMode = false }: any) => {
  const printLogo = safeLocalStorage.getItem('smart_safe_print_logo') || safeLocalStorage.getItem('smart_safe_app_logo') || '';
  if (printFormat === 'thermal') {
    return (
      <div 
        dir="rtl" 
        className={`${isPreviewMode ? 'block' : 'hidden print:block'} bg-white text-black font-sans box-border`}
        style={{
          paddingRight: `${thermalMargins.right}px`,
          paddingLeft: `${thermalMargins.left}px`,
          paddingTop: `${thermalMargins.top}px`,
          fontSize: '12px',
          lineHeight: '1.4'
        }}
      >
        <div className="text-center pb-2 border-b border-black mb-2 flex flex-col items-center gap-1.5">
          {printLogo && (
            <img src={printLogo} alt="Logo" className="h-10 w-auto object-contain max-h-[40px]" referrerPolicy="no-referrer" />
          )}
          <div>
            <h2 className="font-bold text-sm">{companyName}</h2>
            <h3 className="font-bold text-xs mt-1">محضر جرد الخزينة وتفنيد النقدية</h3>
            <p className="text-[10px]" dir="ltr">{state.date} - {new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</p>
          </div>
        </div>

        {shiftInfo && (shiftInfo.shiftName || shiftInfo.cashierName) && (
          <div className="text-[11px] mb-2 border-b border-dashed border-gray-400 pb-1">
            {shiftInfo.shiftName && <div>الوردية: <b>{shiftInfo.shiftName}</b></div>}
            {shiftInfo.cashierName && <div>أمين الخزينة: <b>{shiftInfo.cashierName}</b></div>}
            {shiftInfo.receiverName && <div>المستلّم: <b>{shiftInfo.receiverName}</b></div>}
          </div>
        )}

        <div className="mb-2">
          <div className="font-bold border-b border-black pb-0.5 mb-1">تفنيد الفئات:</div>
          {['500', '200', '100', '50', '20', '10', '5', '1'].map(denom => {
            const count = state.cashDenominations?.[denom] || 0;
            if (count === 0) return null;
            return (
              <div key={denom} className="flex justify-between text-[11px] py-0.5">
                <span>فئة {denom}× {count}</span>
                <span dir="ltr" className="font-mono">{formatNum(Number(denom) * count)}</span>
              </div>
            );
          })}
        </div>

        <div className="border-t border-black pt-1 mb-2">
          <div className="flex justify-between font-bold text-xs py-0.5">
            <span>إجمالي الفئات:</span>
            <span dir="ltr">{formatNum(summary.physicalDenominations)}</span>
          </div>
          <div className="flex justify-between font-bold text-xs py-0.5">
            <span>الكاش الفعلي المجلود:</span>
            <span dir="ltr">{formatNum(summary.physicalCash)}</span>
          </div>
          <div className="flex justify-between font-bold text-xs py-0.5">
            <span>الرصيد الدفتري المتوقع:</span>
            <span dir="ltr">{formatNum(summary.expectedCash)}</span>
          </div>
          <div className="flex justify-between font-black text-xs border-t border-dashed border-black pt-1 mt-1">
            <span>الفارق (عجز / فائض):</span>
            <span dir="ltr">{summary.difference > 0 ? '+' : ''}{formatNum(summary.difference)}</span>
          </div>
        </div>

        {shiftInfo?.varianceNotes && (
          <div className="text-[10px] bg-gray-100 p-1 rounded mb-2 border border-gray-300">
            <b>ملاحظات:</b> {shiftInfo.varianceNotes}
          </div>
        )}

        <div className="mt-4 pt-2 border-t border-black text-center text-[10px] space-y-3">
          <div>توقيع أمين الخزينة: ........................</div>
          <div>توقيع المستلّم: ........................</div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="hidden print:block rtl w-full min-h-screen bg-white text-black font-sans p-8 box-border print:!m-0">
      <div className="flex justify-between items-start mb-6 pb-4 border-b-4 border-double border-slate-800">
        <div className="flex-1 text-right flex items-center gap-3">
          {printLogo && (
            <img src={printLogo} alt="Logo" className="h-12 w-auto object-contain shrink-0" referrerPolicy="no-referrer" />
          )}
          <div>
            <h2 className="text-xl font-bold text-slate-900">{companyName}</h2>
            <p className="text-xs text-slate-600">محضر جرد وتفنيد نقدية الخزينة</p>
          </div>
        </div>
        <div className="flex-[2] text-center">
          <h1 className="text-2xl font-black text-slate-900 border-2 border-slate-900 inline-block px-5 py-2 rounded-[4px] shadow-[2px_2px_0_0_rgba(17,24,39,1)]">
            محضر جرد الخزينة وتفنيـد النقدية
          </h1>
        </div>
        <div className="flex-1 text-left flex flex-col items-end gap-1 text-xs font-bold">
          <p className="border border-slate-300 bg-slate-50 px-2.5 py-1 rounded">التاريخ: <span dir="ltr">{state.date}</span></p>
          <p className="border border-slate-300 bg-slate-50 px-2.5 py-1 rounded">الوردية: {shiftInfo?.shiftName || 'الوردية الأولى'}</p>
          <p className="text-[11px] text-slate-500" dir="ltr">{new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6 text-sm font-semibold bg-slate-50 p-4 border border-slate-300 rounded">
        <div><span className="text-slate-500">أمين الخزينة المسلّم: </span> <span className="font-bold">{shiftInfo?.cashierName || 'غير محدد'}</span></div>
        <div><span className="text-slate-500">المستلّم / المشرف: </span> <span className="font-bold">{shiftInfo?.receiverName || 'غير محدد'}</span></div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="border border-slate-300 rounded overflow-hidden">
          <div className="bg-slate-100 font-bold p-2.5 border-b border-slate-300 text-center">تفنيد الفئات النقدية (Bills)</div>
          <table className="w-full text-center text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-2">الفئة</th>
                <th className="py-2">العدد</th>
                <th className="py-2 text-left px-3">المجموع</th>
              </tr>
            </thead>
            <tbody>
              {['500', '200', '100', '50', '20', '10', '5', '1'].map(denom => {
                const count = state.cashDenominations?.[denom] || 0;
                const total = Number(denom) * count;
                return (
                  <tr key={denom} className="border-b border-slate-100">
                    <td className="py-2 font-bold bg-slate-50/50">{denom} ر.س</td>
                    <td className="py-2 font-mono">{count}</td>
                    <td className="py-2 text-left px-3 font-mono font-bold" dir="ltr">{formatNum(total)}</td>
                  </tr>
                );
              })}
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-300">
                <td colSpan={2} className="py-2.5 px-3 text-right">إجمالي الفئات:</td>
                <td className="py-2.5 text-left px-3 font-mono text-indigo-700 font-black" dir="ltr">{formatNum(summary.physicalDenominations)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-4">
          <div className="border border-slate-300 rounded p-4 bg-slate-50">
            <h3 className="font-bold text-base border-b border-slate-300 pb-2 mb-3">نتيجة مطابقة الخزينة</h3>
            <div className="flex justify-between py-1.5 border-b border-slate-200">
              <span>الرصيد الدفتري المتوقع:</span>
              <span className="font-mono font-bold" dir="ltr">{formatNum(summary.expectedCash)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200">
              <span>الكاش المجلود الفعلي:</span>
              <span className="font-mono font-bold" dir="ltr">{formatNum(summary.physicalCash)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200">
              <span>الأموال المعلقة (صافي):</span>
              <span className="font-mono font-bold" dir="ltr">{formatNum(summary.totalPendingOwedToUs - summary.totalPendingOwedByUs)}</span>
            </div>
            <div className="flex justify-between py-2 font-black text-lg border-t-2 border-slate-400 mt-2">
              <span>الفارق (عجز / فائض):</span>
              <span className={`font-mono ${summary.difference === 0 ? 'text-emerald-700' : summary.difference > 0 ? 'text-blue-700' : 'text-rose-700'}`} dir="ltr">
                {summary.difference > 0 ? '+' : ''}{formatNum(summary.difference)}
              </span>
            </div>
          </div>

          {(state.customCashAmounts || []).length > 0 && (
            <div className="border border-slate-300 rounded p-3">
              <h4 className="font-bold text-xs text-slate-600 mb-2 border-b border-slate-200 pb-1">المبالغ النقدية المجمعة (الرزم)</h4>
              <div className="flex flex-col gap-1 text-xs">
                {state.customCashAmounts.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between py-1 border-b border-slate-100">
                    <span>{item.name || 'رزمة نقدية'}</span>
                    <span className="font-mono font-bold" dir="ltr">{formatNum(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {shiftInfo?.varianceNotes && (
        <div className="border border-amber-300 bg-amber-50 p-4 rounded mb-6 text-sm">
          <h4 className="font-bold text-amber-900 mb-1">ملاحظات وتفسير الفارق / الجرد:</h4>
          <p className="text-amber-800 whitespace-pre-wrap">{shiftInfo.varianceNotes}</p>
        </div>
      )}

      <div className="mt-12 pt-6 border-t-2 border-slate-300 grid grid-cols-3 gap-6 text-center text-xs font-bold">
        <div>
          <p className="mb-8">توقيع أمين الخزينة المسلّم</p>
          <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
        </div>
        <div>
          <p className="mb-8">توقيع المستلّم / المحاسب</p>
          <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
        </div>
        <div>
          <p className="mb-8">توقيع مدير الفرع / الاعتماد</p>
          <div className="border-b border-dashed border-slate-400 w-3/4 mx-auto"></div>
        </div>
      </div>
    </div>
  );
};

const ComprehensivePrintView = ({ companyName, state, summary, formatNum }: any) => {
  return (
    <div dir="rtl" className="hidden print:block rtl w-full min-h-screen bg-white dark:bg-slate-900 print:bg-white text-black font-sans p-8 box-border print:!m-0">
      <div className="flex justify-between items-start mb-4 pb-3 border-b-4 border-double border-gray-400">
        <div className="flex-1 text-right">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white print:text-black">{companyName}</h2>
        </div>
        <div className="flex-[2] text-center">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white print:text-black border-2 border-slate-900 dark:border-white print:border-slate-800 inline-block px-4 py-1.5 rounded-[4px] shadow-[2px_2px_0_0_rgba(17,24,39,1)] dark:shadow-[2px_2px_0_0_rgba(255,255,255,1)] print:shadow-[2px_2px_0_0_rgba(17,24,39,1)]">ملخص الخزينة اليومي</h1>
        </div>
        <div className="flex-1 text-left flex flex-col items-end gap-1">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">التاريخ: <span dir="ltr" className="font-mono">{state.date}</span></p>
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">الطباعة: <span dir="ltr" className="font-mono">{new Date().toLocaleDateString('en-GB')} {new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="border-2 border-gray-300 rounded-[4px] p-4">
          <h2 className="text-xl font-bold bg-slate-50 dark:bg-slate-800/50 -mx-4 -mt-4 mb-4 p-2 text-center rounded-t-lg border-b-2 border-gray-300">بيانات الأرصدة</h2>
          <table className="w-full text-right font-medium">
            <tbody>
              <tr className="border-b border-gray-200"><td className="py-4">رصيد أول المدة</td><td dir="ltr" className="py-2 text-left">{formatNum(state.previousBalance)}</td></tr>
              <tr className="border-b border-gray-200"><td className="py-4">إجمالي الإيرادات (+)</td><td dir="ltr" className="py-2 text-left text-green-700">{formatNum(summary.totalCashIn)}</td></tr>
              <tr className="border-b border-gray-200"><td className="py-4">إجمالي المصروفات (-)</td><td dir="ltr" className="py-2 text-left text-red-700">{formatNum(summary.totalCashOut)}</td></tr>
              <tr className="bg-slate-50 dark:bg-slate-800/50/50 font-bold text-lg"><td className="py-3">الرصيد الدفتري المتوقع</td><td dir="ltr" className="py-3 text-left">{formatNum(summary.expectedCash)}</td></tr>
              <tr className="bg-slate-100 dark:bg-slate-800 font-bold text-lg"><td className="py-3">الرصيد الفعلي (الخزينة)</td><td dir="ltr" className="py-3 text-left">{formatNum(summary.actualCash)}</td></tr>
              <tr className={`font-black text-xl ${summary.difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                <td className="py-3 pt-4 border-t-2 border-gray-400">العجز أو الزيادة</td>
                <td dir="ltr" className="py-3 pt-4 border-t-2 border-gray-400 text-left">{summary.difference > 0 ? '+' : ''}{formatNum(summary.difference)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="border-2 border-gray-300 rounded-[4px] p-4">
          <h2 className="text-xl font-bold bg-slate-50 dark:bg-slate-800/50 -mx-4 -mt-4 mb-4 p-2 text-center rounded-t-lg border-b-2 border-gray-300">ملخص الإيرادات والنقاط</h2>
          <table className="w-full text-right font-medium text-[15px]">
            <thead>
              <tr className="border-b border-gray-300 text-gray-600">
                <th className="py-1">نقطة البيع</th><th className="py-1 text-center">الصافي</th><th className="py-1 text-left">شبكات</th>
              </tr>
            </thead>
            <tbody>
              {(state.posData || []).map((pos: any, i: number) => {
                const net = pos.sales - pos.returns;
                const networksTotal = pos.networks.reduce((a: number, b: any) => a + (typeof b === 'number' ? b : b.amount || 0), 0);
                return (
                  <tr key={i} className="border-b border-gray-200 last:border-0 relative">
                     <td className="py-4 font-bold w-1/3">{pos.name || 'بدون اسم'}</td>
                     <td className="py-4 text-center" dir="ltr">{formatNum(net)}</td>
                     <td className="py-4 text-left" dir="ltr">{formatNum(networksTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {((state.expenseRefunds) || []).length > 0 && (
             <div className="mt-4 pt-4 border-t border-gray-300">
               <p className="font-bold mb-2">إيرادات أخرى (إضافات للخزينة):</p>
               {(state.expenseRefunds || []).map((e: any, i: number) => (
                  <div key={i} className="flex justify-between text-[15px] py-1">
                    <span>{e.name}</span><span dir="ltr" className="font-medium">{formatNum(e.amount)}</span>
                  </div>
               ))}
             </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="border-2 border-gray-300 rounded-[4px] p-4">
          <h2 className="text-xl font-bold bg-slate-50 dark:bg-slate-800/50 -mx-4 -mt-4 mb-4 p-2 text-center rounded-t-lg border-b-2 border-gray-300">المصروفات والمدفوعات</h2>
          <div className="space-y-4">
            <div>
              <h3 className="font-bold underline decoration-gray-400 mb-1">مصروفات متنوعة</h3>
              {((state.expenses) || []).length > 0 ? (state.expenses || []).map((e: any, i: number) => (
                  <div key={i} className="flex justify-between text-[15px] py-1 border-b border-gray-100 last:border-0">
                    <span>{e.name}</span><span dir="ltr">{formatNum(e.amount)}</span>
                  </div>
              )) : <p className="text-gray-500 text-[15px]">لا يوجد</p>}
            </div>
            <div>
              <h3 className="font-bold underline decoration-gray-400 mb-1">تحويلات عملاء (يخصم من الخزينة)</h3>
              {((state.customerTransfers) || []).length > 0 ? (state.customerTransfers || []).map((e: any, i: number) => (
                  <div key={i} className="flex justify-between text-[15px] py-1 border-b border-gray-100 last:border-0">
                    <span>{e.name}</span><span dir="ltr">{formatNum(e.amount)}</span>
                  </div>
              )) : <p className="text-gray-500 text-[15px]">لا يوجد</p>}
            </div>
            <div>
              <h3 className="font-bold underline decoration-gray-400 mb-1">سداد شركات / موردين</h3>
              {((state.companyPayments) || []).length > 0 ? (state.companyPayments || []).map((e: any, i: number) => (
                  <div key={i} className="flex justify-between text-[15px] py-1 border-b border-gray-100 last:border-0">
                    <span>{e.name}</span><span dir="ltr">{formatNum(e.amount)}</span>
                  </div>
              )) : <p className="text-gray-500 text-[15px]">لا يوجد</p>}
            </div>
          </div>
        </div>

        <div className="border-2 border-gray-300 rounded-[4px] p-4">
          <h2 className="text-xl font-bold bg-slate-50 dark:bg-slate-800/50 -mx-4 -mt-4 mb-4 p-2 text-center rounded-t-lg border-b-2 border-gray-300">ملاحظات وعهدة</h2>
           <div>
              <h3 className="font-bold underline decoration-gray-400 mb-1">إيداعات بنكية (خوارج)</h3>
              {((state.cashDeposits) || []).length > 0 ? (state.cashDeposits || []).map((e: any, i: number) => (
                  <div key={i} className="flex justify-between text-[15px] py-1 border-b border-gray-100 last:border-0">
                    <span>{e.name}</span><span dir="ltr">{formatNum(e.amount)}</span>
                  </div>
              )) : <p className="text-gray-500 text-[15px]">لا يوجد</p>}
            </div>
            <div className="mt-4">
              <h3 className="font-bold underline decoration-gray-400 mb-1">أموال معلقة (آجل)</h3>
              <div className="flex justify-between text-[15px] py-1">
                 <span>لنا (تضاف للعهدة):</span><span dir="ltr" className="font-bold">{formatNum(summary.totalPendingOwedToUs)}</span>
              </div>
              <div className="flex justify-between text-[15px] py-1">
                 <span>علينا (تخصم من العهدة):</span><span dir="ltr" className="font-bold">{formatNum(summary.totalPendingOwedByUs)}</span>
              </div>
            </div>
        </div>
      </div>
      
      <div className="mt-8 pt-8 border-t-2 border-black flex justify-between px-16 text-xl font-bold">
        <div className="text-center">
          <p className="mb-8">توقيع المستلم</p>
          <p>.......................</p>
        </div>
        <div className="text-center">
          <p className="mb-8">توقيع المُسلِّم</p>
          <p>.......................</p>
        </div>
      </div>
    </div>
  );
};
const PendingPrintView = ({ companyName, pendingOwedToUs, pendingOwedByUs, formatNum, isPdfMode = false, id }: any) => {
  const sumOwedToUs = pendingOwedToUs.reduce((a: number, b: any) => a + b.amount, 0);
  const sumOwedByUs = pendingOwedByUs.reduce((a: number, b: any) => a + b.amount, 0);

  return (
    <div id={id} dir="rtl" className={isPdfMode ? "rtl bg-white text-black font-sans w-[800px] mx-auto p-10 box-border" : "hidden print:block rtl w-full bg-white text-black font-sans py-8 px-6 box-border print:!m-0"}>
      
      {/* Header aligned perfectly */}
      <div className="flex justify-between items-start mb-4 pb-3 border-b-4 border-double border-gray-400">
        <div className="flex-[1.5] text-right">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white print:text-black">{companyName}</h2>
        </div>
        <div className="flex-[2] text-center">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white print:text-black border-2 border-slate-900 dark:border-white print:border-slate-800 inline-block px-5 py-1.5 rounded-[4px] shadow-[2px_2px_0_0_rgba(17,24,39,1)] dark:shadow-[2px_2px_0_0_rgba(255,255,255,1)] print:shadow-[2px_2px_0_0_rgba(17,24,39,1)]">تقرير الأموال المعلقة</h1>
        </div>
        <div className="flex-1 text-left flex flex-col items-end gap-1">
           <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">التاريخ: <span dir="ltr" className="font-mono">{new Date().toLocaleDateString('en-GB')}</span></p>
           <p className="text-sm font-bold text-slate-700 dark:text-slate-300 print:text-slate-700 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 print:border-slate-200 print:bg-slate-50 px-2 rounded-[4px]">الوقت: <span dir="ltr" className="font-mono">{new Date().toLocaleTimeString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</span></p>
        </div>
      </div>

      <div className="columns-1 print:columns-2 gap-8 items-start" style={{ columnRule: '1px solid #cbd5e1' }}>
        
        {/* Us Column */}
        <div className="flex flex-col border border-slate-300 rounded-[4px] mb-8">
          <div className="bg-slate-100 p-3 flex justify-between items-center border-b border-slate-300 break-inside-avoid">
             <h3 className="text-lg font-bold text-slate-800">لنا (سلف / عهد)</h3>
             <span dir="ltr" className="font-mono font-black text-lg text-slate-900">{formatNum(sumOwedToUs)}</span>
          </div>
          <div className="bg-white">
            <table className="w-full text-right border-collapse">
              <thead className="break-inside-avoid">
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="p-2 font-bold text-slate-600 text-xs w-10 text-center">#</th>
                  <th className="p-2 font-bold text-slate-600 text-[13px]">الاسم</th>
                  <th className="p-2 font-bold text-slate-600 text-[13px] text-left">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {pendingOwedToUs.length > 0 ? pendingOwedToUs.map((item: any, idx: number) => (
                  <tr key={item.id} className="border-b border-slate-100 last:border-0 break-inside-avoid">
                    <td className="p-2 text-center text-slate-500 font-bold text-sm">{idx + 1}</td>
                    <td className="p-2 font-bold text-slate-800 text-[15px]">{item.name}</td>
                    <td className="p-2 font-mono font-bold text-slate-900 text-[15px] text-left" dir="ltr">{formatNum(item.amount)}</td>
                  </tr>
                )) : (
                  <tr className="break-inside-avoid">
                    <td colSpan={3} className="p-6 text-center text-slate-400 font-bold text-sm">لا توجد أموال معلقة لنا</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Them Column */}
        <div className="flex flex-col border border-slate-300 rounded-[4px] mb-8">
          <div className="bg-slate-100 p-3 flex justify-between items-center border-b border-slate-300 break-inside-avoid">
             <h3 className="text-lg font-bold text-slate-800">علينا (أمانات / مستحقات)</h3>
             <span dir="ltr" className="font-mono font-black text-lg text-slate-900">{formatNum(sumOwedByUs)}</span>
          </div>
          <div className="bg-white">
            <table className="w-full text-right border-collapse">
              <thead className="break-inside-avoid">
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="p-2 font-bold text-slate-600 text-xs w-10 text-center">#</th>
                  <th className="p-2 font-bold text-slate-600 text-[13px]">الاسم</th>
                  <th className="p-2 font-bold text-slate-600 text-[13px] text-left">المبلغ</th>
                </tr>
              </thead>
              <tbody>
                {pendingOwedByUs.length > 0 ? pendingOwedByUs.map((item: any, idx: number) => (
                  <tr key={item.id} className="border-b border-slate-100 last:border-0 break-inside-avoid">
                    <td className="p-2 text-center text-slate-500 font-bold text-sm">{idx + 1}</td>
                    <td className="p-2 font-bold text-slate-800 text-[15px]">{item.name}</td>
                    <td className="p-2 font-mono font-bold text-slate-900 text-[15px] text-left" dir="ltr">{formatNum(item.amount)}</td>
                  </tr>
                )) : (
                  <tr className="break-inside-avoid">
                    <td colSpan={3} className="p-6 text-center text-slate-400 font-bold text-sm">لا توجد أموال معلقة علينا</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>


      <div className="mt-8 p-4 border-2 border-slate-300 bg-slate-50 rounded-[4px] flex justify-between items-center">
         <div className="text-lg font-bold text-slate-800">صافي فرق المعلق: 
            <span dir="ltr" className="mx-3 font-mono text-xl text-black">{formatNum(Math.abs(sumOwedToUs - sumOwedByUs))}</span>
            <span className="text-[15px] text-slate-600">({sumOwedToUs - sumOwedByUs >= 0 ? 'صافي لنا' : 'صافي علينا'})</span>
         </div>
         <div className="text-[15px] font-bold text-slate-500">
            توقيع المراجع: ..............................
         </div>
      </div>
      
    </div>
  );
};

const AnalyticsView = ({ history, currentState, formatNum, onUpdate }: any) => {
  const [dateRange, setDateRange] = useState<'all' | 'year' | 'month'>('all');
  
  const allData = [...history.map((s: any) => ({ ...s.state, isCurrent: false })), { ...currentState, isCurrent: true }];
  
  let metricsRawData = allData.map(state => {
    const netSales = state.posData ? state.posData.reduce((acc: number, pos: any) => acc + (pos.sales - pos.returns), 0) : 0;
    const refunds = state.expenseRefunds ? state.expenseRefunds.reduce((a:number, c:any)=>a+c.amount, 0) : 0;
    const totalIn = netSales + refunds;

    const exp1 = state.expenses ? state.expenses.reduce((a:number,c:any)=>a+c.amount,0) : 0;
    const exp2 = state.companyPayments ? state.companyPayments.reduce((a:number,c:any)=>a+c.amount,0) : 0;
    const exp3 = state.customerTransfers ? state.customerTransfers.reduce((a:number,c:any)=>a+c.amount,0) : 0;
    const totalOut = exp1 + exp2 + exp3;
    
    const posSalesBreakdown = state.posData ? state.posData.map((pos: any) => ({ name: pos.name || 'بدون اسم', sales: pos.sales - pos.returns })) : [];

    const parts = state.date.split('/');
    let month = '', day = '', year = '';
    let dObj = new Date();
    
    if (parts.length === 3) {
      day = parts[0]; month = parts[1]; year = parts[2];
      dObj = new Date(Number(year), Number(month) - 1, Number(day));
    }
    
    return {
      isHistoricalDay: false,
      historicalId: '',
      dateStr: state.date,
      dateObj: dObj,
      monthYear: parts.length === 3 ? `${month}/${year}` : 'غير محدد',
      sales: totalIn,
      pureNetSales: netSales,
      expenses: totalOut,
      net: totalIn - totalOut,
      isCurrent: state.isCurrent,
      dateName: parts.length === 3 ? `${day}/${month}` : state.date,
      posSalesBreakdown,
      year: year,
      month: month
    };
  });

  if (currentState.historicalSales && Array.isArray(currentState.historicalSales)) {
    currentState.historicalSales.forEach((hist: any) => {
      if (hist.type === 'day') {
        const parts = hist.dateStr.split('/');
        if (parts.length === 3) {
           metricsRawData.push({
             dateStr: hist.dateStr,
             dateObj: new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])),
             monthYear: `${parts[1]}/${parts[2]}`,
             sales: hist.netSales,
             pureNetSales: hist.netSales,
             expenses: 0,
             net: hist.netSales,
             isCurrent: false,
             isHistoricalDay: true,
             historicalId: hist.id,
             dateName: `${parts[0]}/${parts[1]}`,
             posSalesBreakdown: [],
             year: parts[2],
             month: parts[1]
           });
        }
      }
    });
  }

  const uniqueMetricsMap = new Map();
  metricsRawData.forEach(item => {
    if (!uniqueMetricsMap.has(item.dateStr)) {
      uniqueMetricsMap.set(item.dateStr, item);
    } else {
      // Prioritize current over historical or history ones
      if (item.isCurrent) {
        uniqueMetricsMap.set(item.dateStr, item);
      }
    }
  });

  const dailyMetricsRaw = Array.from(uniqueMetricsMap.values()).sort((a: any, b: any) => a.dateObj.getTime() - b.dateObj.getTime());
  
  const currentYearStr = new Date().getFullYear().toString();
  const currentMonthStr = String(new Date().getMonth() + 1).padStart(2, '0');
  
  const dailyMetrics = dailyMetricsRaw.filter((d: any) => {
    if (dateRange === 'year') return d.year === currentYearStr;
    if (dateRange === 'month') return d.year === currentYearStr && d.month === currentMonthStr;
    return true;
  });

  const totalSalesVal = dailyMetrics.reduce((sum, d) => sum + d.pureNetSales, 0);
  const totalExpensesVal = dailyMetrics.reduce((sum, d) => sum + d.expenses, 0);
  const totalNetVal = totalSalesVal - totalExpensesVal;
  const daysRecorded = dailyMetrics.length;
  const avgDailySales = daysRecorded > 0 ? totalSalesVal / daysRecorded : 0;

  const posAgg = dailyMetrics.reduce((acc: any, curr: any) => {
    curr.posSalesBreakdown.forEach((pos: any) => {
      if (!acc[pos.name]) acc[pos.name] = 0;
      acc[pos.name] += pos.sales;
    });
    return acc;
  }, {});

  const posChartData = Object.keys(posAgg).map(key => ({
    name: key,
    value: posAgg[key]
  })).sort((a, b) => b.value - a.value).filter(p => p.value > 0);

  const formatCurrency = (val: number) => Math.floor(val).toLocaleString('en-US');
  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);

  const handleAnalyzeSales = async () => {
    setAiLoading(true);
    try {
      const summaryText = dailyMetrics.map((d: any) => `- التاريخ ${d.dateStr}: مبيعات ${formatNum(d.pureNetSales)}, منصرفات ${formatNum(d.expenses)}`).join('\n');
      const prompt = `بصفتك محلل مالي ومدير حسابات استراتيجي، قم بتحليل بيانات الخزينة التالية وقدم تقريراً مفصلاً باللغة العربية:

1. **ملخص الأداء:** جدول يوضح إجمالي المبيعات، والمنصرفات، وصافي الأرباح للمدة المحددة.
2. **رؤى مالية:** تحليل لكفاءة الأداء، هل هناك تضخم في المصروفات؟
3. **التوصيات:** 3 نصائح عملية لتحسين الأداء.

البيانات:
${summaryText.substring(0, 3000)}

ملاحظات:
- استخدم جداول Markdown.
- كن إيجابياً ومحترفاً في لهجتك.
- استخدم رموز تعبيرية (📊، 💰، 💡)`;

      const { GoogleGenAI } = await import('@google/genai');
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });
      setAiAnalysis(response.text);
    } catch (err) {
      console.error("AI Analysis failed:", err);
      setAiAnalysis("حدث خطأ أثناء الاتصال بالذكاء الاصطناعي.");
    } finally {
      setAiLoading(false);
    }
  };

  const calculateGrowthPercentage = () => {
     // A simple fallback if we don't have previous period exactly, just return a random positive looking string or empty.
     // Better not to fake data, we can just return an empty string if we can't reliably compute it.
     return ''; 
  };

  return (
    <div className="space-y-6 print:block print:w-full animate-in fade-in zoom-in-95 duration-300 pb-10">
      
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 print:hidden bg-transparent py-2">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Activity className="text-slate-900 dark:text-white tracking-tight" />
            لوحة التأشيرات والتحليلات
          </h2>
          <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 font-medium">نظرة شاملة ومتقدمة على مؤشرات الأداء والنمو المالي</p>
        </div>
        
        <div className="flex bg-white dark:bg-slate-900 print:bg-white/80 p-1 rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/50 w-full sm:w-auto">
          {[
            { id: 'all', label: 'كل الأوقات' },
            { id: 'year', label: 'العام الحالي' },
            { id: 'month', label: 'الشهر الحالي' }
          ].map(rt => (
            <button 
              key={rt.id}
              onClick={() => { setDateRange(rt.id as any); setAiAnalysis(null); }}
              className={`flex-1 sm:px-6 py-2 text-[13px] sm:text-sm font-bold rounded-[4px] transition-all duration-300 ${dateRange === rt.id ? 'bg-slate-800 text-white shadow-sm border-slate-700' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50'}`}
            >
              {rt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 print:hidden">
        <div className="bg-white dark:bg-slate-900 print:bg-white p-5 rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/60 relative overflow-hidden group hover:border-slate-300 dark:border-slate-600 transition-all duration-300">
          
          <p className="text-slate-500 dark:text-slate-400 text-[13px] font-medium mb-3 flex items-center gap-2">
             <TrendingUp size={16} className="text-slate-900 dark:text-white"/> إجمالي المبيعات
          </p>
          <div className="flex items-end justify-between">
            <h3 className="text-[26px] font-bold text-slate-800 dark:text-slate-200 font-mono tracking-tight" dir="ltr">{formatCurrency(totalSalesVal)}</h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 print:bg-white p-5 rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/60 relative overflow-hidden group hover:border-slate-300 dark:border-slate-600 transition-all duration-300">
          
          <p className="text-slate-500 dark:text-slate-400 text-[13px] font-medium mb-3 flex items-center gap-2">
            <TrendingDown size={16} className="text-rose-500"/> المنصرفات والمدفوعات
          </p>
          <div className="flex items-end justify-between">
            <h3 className="text-[26px] font-bold text-slate-800 dark:text-slate-200 font-mono tracking-tight" dir="ltr">{formatCurrency(totalExpensesVal)}</h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 print:bg-white p-5 rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/60 relative overflow-hidden group hover:border-slate-300 dark:border-slate-600 transition-all duration-300">
          
          <p className="text-slate-500 dark:text-slate-400 text-[13px] font-medium mb-3 flex items-center gap-2">
            <Wallet size={16} className="text-[#2b7d2b] text-brand-success"/> صافي التدفق المالي
          </p>
          <div className="flex items-end justify-between">
            <h3 className={`text-[26px] font-bold font-mono tracking-tight ${totalNetVal >= 0 ? 'text-slate-800 dark:text-slate-200' : 'text-slate-800 dark:text-slate-200'}`} dir="ltr">{formatCurrency(totalNetVal)}</h3>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 print:bg-white p-5 rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/60 relative overflow-hidden group hover:border-slate-300 dark:border-slate-600 transition-all duration-300">
          <div className="absolute top-0 right-0 w-1.5 h-full bg-indigo-500"></div>
          <p className="text-slate-500 dark:text-slate-400 text-[13px] font-medium mb-3 flex items-center gap-2">
            <CalendarDays size={16} className="text-indigo-500"/> المتوسط اليومي
          </p>
          <div className="flex items-end justify-between">
            <h3 className="text-[26px] font-bold text-slate-800 dark:text-slate-200 font-mono tracking-tight" dir="ltr">{formatCurrency(avgDailySales)}</h3>
            <div className="text-indigo-600 bg-indigo-50/80 px-2 py-1 rounded-[4px] text-[11px] font-bold">
               ${daysRecorded} أيام
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Trend Combo Chart */}
        <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-xl p-6 rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-200 dark:border-slate-700/60 lg:col-span-2 flex flex-col transition-all hover:shadow-lg">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2 text-lg">
              <LineChartIcon className="text-slate-900 dark:text-white" size={20} /> الاتجاه العام للمبيعات والمصروفات
            </h3>
          </div>
          {dailyMetrics.length >= 2 ? (
            <div className="h-[320px] w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dailyMetrics} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="dateName" tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'monospace' }} axisLine={false} tickLine={false} tickMargin={10} minTickGap={20} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'monospace' }} axisLine={false} tickLine={false} tickFormatter={(val) => `${val >= 1000 ? val/1000 + 'k' : val}`} />
                  <RechartsTooltip 
                    formatter={(value: number, name: string) => [formatNum(value), name === 'pureNetSales' ? 'المبيعات الصافية' : 'المصروفات والمدفوعات']}
                    labelFormatter={(label) => `التاريخ: ${label}`}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)', fontFamily: 'Cairo', textAlign: 'right', fontWeight: 'bold' }}
                    itemStyle={{ padding: '4px 0' }}
                  />
                  <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: '13px', paddingTop: '15px' }} />
                  <Area type="monotone" dataKey="pureNetSales" name="المبيعات الصافية" fill="url(#colorSales)" stroke="#3b82f6" strokeWidth={3} activeDot={{r: 6, strokeWidth: 0}} />
                  <Line type="monotone" dataKey="expenses" name="المصروفات والمدفوعات" stroke="#f43f5e" strokeWidth={2} dot={{ r: 3, fill: '#f43f5e', strokeWidth: 0 }} activeDot={{r: 5, strokeWidth: 0}} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] border border-dashed border-slate-200 dark:border-slate-700 min-h-[250px]">
              <LineChartIcon size={40} className="mb-3 opacity-30" />
              <p className="font-medium text-[15px]">نحتاج إلى يومين على الأقل لتوضيح الاتجاه</p>
            </div>
          )}
        </div>

        {/* POS Breakdown Chart */}
        <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-xl p-6 rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-200 dark:border-slate-700/60 flex flex-col transition-all hover:shadow-lg">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-2 text-lg">
            <PieChartIcon className="text-[#2b7d2b] text-brand-success" size={20} /> مساهمة نقاط البيع
          </h3>
          {posChartData.length > 0 ? (
            <div className="h-[280px] w-full flex flex-col" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={posChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {posChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity outline-none" />
                    ))}
                  </Pie>
                  <RechartsTooltip 
                    formatter={(value: number) => formatNum(value)}
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontFamily: 'Cairo', textAlign: 'right', fontSize: '14px', fontWeight: 'bold' }}
                  />
                  <Legend layout={undefined} verticalAlign="bottom" align="center" wrapperStyle={{ fontFamily: 'Cairo', fontSize: '12px', paddingTop: '10px' }} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] border border-dashed border-slate-200 dark:border-slate-700 min-h-[250px]">
              <PieChartIcon size={40} className="mb-3 opacity-30" />
              <p className="font-medium text-[15px]">تصنيف مبيعات النقاط غير متاح</p>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Debts Breakdown & Active Peak Trading Periods */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
        
        {/* Debts Breakdown (Owed To Us vs By Us) - Donut Pie Chart */}
        <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-xl p-6 rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-200 dark:border-slate-700/60 flex flex-col transition-all hover:shadow-lg">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2 flex items-center gap-2 text-lg">
            <PieChartIcon className="text-indigo-600" size={20} /> توزيع الديون والالتزامات المعلقة
          </h3>
          <p className="text-xs text-slate-500 mb-4">مقارنة إجمالي الذمم والالتزامات المستحقة لنا بذمم الغير المستحقة علينا</p>
          
          {(() => {
            const totalOwedToUs = currentState.pendingFundsOwedToUs ? currentState.pendingFundsOwedToUs.reduce((sum: number, item: any) => sum + item.amount, 0) : 0;
            const totalOwedByUs = currentState.pendingFundsOwedByUs ? currentState.pendingFundsOwedByUs.reduce((sum: number, item: any) => sum + item.amount, 0) : 0;
            
            const debtChartData = [
              { name: 'ذمم مدينة (لنا بالخارج)', value: totalOwedToUs, color: '#10b981' },
              { name: 'ذمم دائنة (علينا للغير)', value: totalOwedByUs, color: '#f43f5e' }
            ].filter(d => d.value > 0);

            if (debtChartData.length > 0) {
              return (
                <div className="h-[280px] w-full flex flex-col justify-between" dir="ltr">
                  <div className="flex-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={debtChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={4}
                          dataKey="value"
                          stroke="none"
                        >
                          {debtChartData.map((entry, index) => (
                            <Cell key={`debt-cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <RechartsTooltip 
                          formatter={(value: number) => formatNum(value)}
                          contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontFamily: 'Cairo', textAlign: 'right', fontSize: '14px', fontWeight: 'bold' }}
                        />
                        <Legend layout={undefined} verticalAlign="bottom" align="center" wrapperStyle={{ fontFamily: 'Cairo', fontSize: '12px' }} iconType="circle" />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-right mt-2 bg-slate-50 dark:bg-slate-800/30 p-3 rounded-[4px] grid grid-cols-2 gap-2 text-xs font-bold" style={{ direction: 'rtl' }}>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-slate-400">إجمالي مستحقاتنا (لنا):</span>
                      <span className="text-emerald-600 text-sm" dir="ltr">{formatNum(totalOwedToUs)}</span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-slate-400">إجمالي التزاماتنا (علينا):</span>
                      <span className="text-rose-600 text-sm" dir="ltr">{formatNum(totalOwedByUs)}</span>
                    </div>
                  </div>
                </div>
              );
            } else {
              return (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] border border-dashed border-slate-200 dark:border-slate-700 min-h-[250px]">
                  <PieChartIcon size={40} className="mb-3 opacity-30" />
                  <p className="font-medium text-[15px]">لا يوجد ذمم أو ديون معلقة حالياً</p>
                </div>
              );
            }
          })()}
        </div>

        {/* Peak Financial Active Periods - Interactive Bar Chart */}
        <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-xl p-6 rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-200 dark:border-slate-700/60 flex flex-col transition-all hover:shadow-lg">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-2 flex items-center gap-2 text-lg">
            <BarChart3 className="text-blue-600" size={20} /> فترات النشاط المالي Peak Periods (أعلى 5 أيام)
          </h3>
          <p className="text-xs text-slate-500 mb-4">أعلى الأيام من حيث حجم التدفق المالي الكلي (الوارد والمنصرف مجتمعين)</p>
          
          {(() => {
            const activePeriodStats = [...dailyMetrics]
              .sort((a: any, b: any) => (b.sales + b.expenses) - (a.sales + a.expenses))
              .slice(0, 5);

            if (activePeriodStats.length > 0) {
              return (
                <div className="h-[280px] w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activePeriodStats} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="dateName" tick={{ fill: '#64748B', fontSize: 11 }} />
                      <YAxis tick={{ fill: '#64748B', fontSize: 11 }} />
                      <RechartsTooltip 
                        formatter={(value: number, name: string) => [formatNum(value), name === 'pureNetSales' ? 'إجمالي الإيراد' : 'إجمالي المصروف']}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontFamily: 'Cairo', textAlign: 'right', fontSize: '13px', fontWeight: 'bold' }}
                      />
                      <Legend wrapperStyle={{ fontFamily: 'Cairo', fontSize: '12px' }} />
                      <Bar dataKey="pureNetSales" name="إجمالي الإيراد" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="إجمالي المصروف" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              );
            } else {
              return (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] border border-dashed border-slate-200 dark:border-slate-700 min-h-[250px]">
                  <BarChart3 size={40} className="mb-3 opacity-30" />
                  <p className="font-medium text-[15px]">لا يوجد تداولات كافية لتحليل فترات النشاط</p>
                </div>
              );
            }
          })()}
        </div>

      </div>

      {/* AI Assistant Section */}
      <div className="bg-indigo-950 rounded-[4px] shadow-xl p-[2px] relative overflow-hidden mt-8 print:hidden transition-all hover:shadow-2xl">
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/microbial-mat.png')] opacity-10 MixBlendMode-overlay"></div>
        <div className="absolute -top-24 -right-24 w-64 h-64 bg-indigo-600 rounded-full mix-blend-screen filter blur-[80px] opacity-20"></div>
        <div className="bg-[#0f172a]/90 backdrop-blur-xl rounded-[1.4rem] p-6 md:p-8 relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 border border-indigo-500/20">
          <div className="text-right md:flex-1">
            <h3 className="text-xl md:text-2xl font-black text-white mb-2 flex items-center gap-2">
              <Sparkles className="text-indigo-400" /> تحليل مالي متقدم (AI)
            </h3>
            <p className="text-indigo-200 text-[14px] leading-relaxed max-w-2xl opacity-90">
              احصل على تحليل فوري وعميق لبيانات الخزينة والمبيعات ({dateRange === 'all' ? 'لكل الأوقات' : dateRange === 'year' ? 'للعام الحالي' : 'للشهر الحالي'}) لاكتشاف فرص النمو، ومراقبة المصروفات بدقة.
            </p>
          </div>
          <button 
            onClick={handleAnalyzeSales}
            disabled={aiLoading}
            className="w-full md:w-auto shrink-0 bg-white dark:bg-slate-900 print:bg-white text-indigo-900 px-8 py-3.5 rounded-[4px] font-black hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 hover:scale-105 transition-all shadow-[0_4px_20px_rgba(255,255,255,0.15)] disabled:opacity-70 disabled:hover:scale-100 flex items-center justify-center gap-2"
          >
            {aiLoading ? (
              <><div className="w-5 h-5 border-2 border-indigo-900 border-t-transparent rounded-full animate-spin"></div> جاري المعالجة...</>
            ) : (
              <><Sparkles size={18} className="text-indigo-600" /> بدء التحليل</>
            )}
          </button>
        </div>
      </div>

      {/* AI Analysis Result */}
      {aiAnalysis && (
        <div className="bg-gradient-to-b from-indigo-50 to-white border border-indigo-100 rounded-[4px] p-6 md:p-8 shadow-md mt-6 animate-in slide-in-from-top-4 duration-500">
          <div className="flex justify-between items-start mb-6 border-b border-indigo-100 pb-4">
            <h3 className="font-black text-indigo-900 text-xl flex items-center gap-2">
              <FileText className="text-indigo-600" /> تقرير المحلل المالي
            </h3>
            <button onClick={() => setAiAnalysis(null)} className="text-slate-400 hover:text-indigo-700 bg-white dark:bg-slate-900 print:bg-white p-2 rounded-[4px] shadow-sm transition-colors border border-slate-100 dark:border-slate-800">
              <X size={18} />
            </button>
          </div>
          <div className="prose prose-indigo prose-sm sm:prose-base max-w-none 
             prose-headings:text-indigo-900 prose-headings:font-bold prose-h3:text-lg 
             prose-p:leading-relaxed text-slate-700 dark:text-slate-300
             prose-table:w-full prose-table:border-collapse prose-table:rounded-[4px] prose-table:overflow-hidden prose-table:shadow-sm prose-table:my-6
             prose-th:bg-indigo-600 prose-th:text-white prose-th:p-4 prose-th:text-right prose-th:border-0
             prose-td:p-4 prose-td:border-b prose-td:border-indigo-50 prose-tr:bg-white dark:bg-slate-900 print:bg-white prose-tr:hover:bg-indigo-50/30 transition-colors
             prose-strong:text-indigo-900" dir="rtl">
            <Markdown remarkPlugins={[remarkGfm]}>{aiAnalysis}</Markdown>
          </div>
        </div>
      )}

      {/* Daily Records List */}
      <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-xl p-6 rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-200 dark:border-slate-700/60 mt-8 print:hidden transition-all hover:shadow-lg">
        <h3 className="font-bold text-slate-800 dark:text-slate-200 mb-6 flex items-center gap-2 text-lg">
           <Layers className="text-slate-500 dark:text-slate-400" size={20} /> السجلات اليومية ({dailyMetrics.length})
        </h3>
        {dailyMetrics.length > 0 ? (
          <div className="overflow-x-auto rounded-[4px] border border-slate-200 dark:border-slate-700/60">
            <table className="w-full text-right text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                  <th className="py-4 px-6 font-bold w-1/3 text-right">التاريخ</th>
                  <th className="py-4 px-6 font-bold text-center text-slate-800 dark:text-slate-200 font-bold">المبيعات</th>
                  <th className="py-4 px-6 font-bold text-center text-rose-600">المصروفات</th>
                  <th className="py-4 px-6 font-bold text-center text-[#2b7d2b] text-brand-success">الصافي</th>
                </tr>
              </thead>
              <tbody>
                {dailyMetrics.map((day: any, idx: number) => (
                  <tr key={`${day.dateStr}-${idx}`} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50/80 transition-colors">
                    <td className="py-4 px-6 font-bold text-slate-700 dark:text-slate-300 flex items-center gap-3 border-l border-slate-100 dark:border-slate-800">
                      <span className="font-mono text-[14px]">{day.dateStr}</span>
                      {day.isCurrent && <span className="bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md text-[10px] tracking-tight">قيد التشغيل</span>}
                    </td>
                    <td className="py-4 px-6 font-bold text-center text-slate-800 dark:text-slate-200 font-bold font-mono" dir="ltr">{formatCurrency(day.pureNetSales)}</td>
                    <td className="py-4 px-6 font-bold text-center text-rose-600 font-mono" dir="ltr">{formatCurrency(day.expenses)}</td>
                    <td className="py-4 px-6 font-black text-center text-[#2b7d2b] text-brand-success font-mono bg-emerald-50/30" dir="ltr">{formatCurrency(day.pureNetSales - day.expenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-10 text-slate-400 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] border border-dashed border-slate-200 dark:border-slate-700">
            <CalendarDays size={40} className="mb-3 opacity-30" />
            <p className="font-medium text-[15px]">لا يوجد سجلات لهذه الفترة</p>
          </div>
        )}
      </div>

    </div>
  );
};

const SummaryDashboard = ({ state, summary, isExport = false }: { state: AppState, summary: ReturnType<typeof getSummary>, isExport?: boolean }) => {
  if (isExport) {
    return (
      <div className="bg-white dark:bg-slate-900 print:bg-white text-black dark:text-white print:text-black p-6 border border-slate-300 dark:border-slate-600 rounded-[4px] print:border-none print:p-0">
        <h2 className="text-xl font-bold text-center mb-6 border-b border-slate-200 dark:border-slate-700 pb-4 text-slate-800 dark:text-slate-200">ملخص التقفيل اليومي</h2>
        <table className="w-full text-right border-collapse mb-8 text-[15px] text-slate-700 dark:text-slate-300">
          <tbody>
            <tr className="border-b border-slate-100 dark:border-slate-800"><td className="py-3 font-bold cursor-default hover:text-slate-900 dark:text-white transition-colors">رصيد أول المدة</td><td className="py-3 font-bold text-slate-900 dark:text-white" dir="ltr">{formatNum(state.previousBalance)}</td></tr>
            <tr className="border-b border-slate-100 dark:border-slate-800"><td className="py-3 font-bold text-[#2b7d2b] text-brand-success">+ إجمالي الإيرادات (الوارد)</td><td className="py-3 font-bold text-[#2b7d2b] text-brand-success" dir="ltr">{formatNum(summary.totalCashIn)}</td></tr>
            <tr>
              <td colSpan={2} className="py-2 pr-4 text-[13px] text-slate-500 dark:text-slate-400 font-medium">
                <div className="flex justify-between mb-1"><span>صافي المبيعات</span><span dir="ltr">{formatNum(summary.netSales)}</span></div>
                {summary.totalExpenseRefunds > 0 && <div className="flex justify-between mb-1"><span>مردود مصروفات</span><span dir="ltr">{formatNum(summary.totalExpenseRefunds)}</span></div>}
              </td>
            </tr>
            <tr className="border-b border-slate-100 dark:border-slate-800 border-t"><td className="py-3 font-bold text-rose-500">- إجمالي المخصومات (المنصرف)</td><td className="py-3 font-bold text-rose-500" dir="ltr">{formatNum(summary.totalCashOut)}</td></tr>
            <tr>
              <td colSpan={2} className="py-2 pr-4 text-[13px] text-slate-500 dark:text-slate-400 font-medium">
                {summary.totalNetworks > 0 && <div className="flex justify-between mb-1"><span>الشبكات</span><span dir="ltr">{formatNum(summary.totalNetworks)}</span></div>}
                {summary.totalCustomerTransfers > 0 && <div className="flex justify-between mb-1"><span>تحويلات العملاء</span><span dir="ltr">{formatNum(summary.totalCustomerTransfers)}</span></div>}
                {summary.totalCompanyPayments > 0 && <div className="flex justify-between mb-1"><span>سداد شركات وموردين</span><span dir="ltr">{formatNum(summary.totalCompanyPayments)}</span></div>}
                {summary.generalExpensesTotal > 0 && <div className="flex justify-between mb-1"><span>مصروفات عامة</span><span dir="ltr">{formatNum(summary.generalExpensesTotal)}</span></div>}
                {summary.totalCashDeposits > 0 && <div className="flex justify-between mb-1"><span>إيداعات بنكية</span><span dir="ltr">{formatNum(summary.totalCashDeposits)}</span></div>}
                {summary.separatedExpenses.map(exp => (
                  <div key={exp.id} className="flex justify-between mb-1"><span>{exp.name || 'مصروف محدد'}</span><span dir="ltr">{formatNum(exp.amount)}</span></div>
                ))}
              </td>
            </tr>
            <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 opacity-90"><td className="py-3 font-bold text-base text-slate-800 dark:text-slate-200 px-2 rounded-r-lg">الرصيد الدفتري (المتوقع)</td><td className="py-3 font-bold text-base text-slate-900 dark:text-white px-2 rounded-l-lg" dir="ltr">{formatNum(summary.expectedCash)}</td></tr>
          </tbody>
        </table>

        <h3 className="text-lg font-bold mb-4 border-b border-slate-200 dark:border-slate-700 pb-2 text-slate-800 dark:text-slate-200">تفاصيل الجرد الفعلي</h3>
        <table className="w-full text-right border-collapse mb-6 text-[15px] text-slate-700 dark:text-slate-300">
          <tbody>
            <tr className="border-b border-slate-100 dark:border-slate-800"><td className="py-3 font-bold">النقدية الفعلية (الجرد)</td><td className="py-3 font-bold text-slate-900 dark:text-white" dir="ltr">{formatNum(summary.physicalCash)}</td></tr>
            <tr className="border-b border-slate-100 dark:border-slate-800"><td className="py-3 font-bold text-indigo-500">+ أموال معلقة لنا</td><td className="py-3 font-bold text-indigo-500" dir="ltr">{formatNum(summary.totalPendingOwedToUs)}</td></tr>
            <tr className="border-b border-slate-100 dark:border-slate-800"><td className="py-3 font-bold text-slate-500 dark:text-slate-400">- أموال معلقة علينا</td><td className="py-3 font-bold text-slate-500 dark:text-slate-400" dir="ltr">{formatNum(summary.totalPendingOwedByUs)}</td></tr>
            <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 opacity-90"><td className="py-3 font-bold text-base text-slate-800 dark:text-slate-200 px-2 rounded-r-lg">الرصيد الفعلي</td><td className="py-3 font-bold text-base text-slate-900 dark:text-white px-2 rounded-l-lg" dir="ltr">{formatNum(summary.actualCash)}</td></tr>
          </tbody>
        </table>

        <div className={`p-4 rounded-[4px] border text-center font-bold text-lg ${summary.difference === 0 ? 'border-none bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300' : summary.difference > 0 ? 'border-none bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold' : 'border-none bg-rose-50 text-rose-700'}`}>
          {summary.difference === 0 ? 'الخزينة مطابقة' : summary.difference > 0 ? `يوجد زيادة: ${formatNum(Math.abs(summary.difference))}` : `يوجد عجز: ${formatNum(Math.abs(summary.difference))}`}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="pro-card overflow-hidden print:bg-white dark:bg-slate-900 print:bg-white print:text-black dark:text-white print:text-black print:border print:border-slate-300 dark:border-slate-600">
        <div className="p-4 md:p-5 border-b border-slate-100 dark:border-slate-800 print:border-slate-200 dark:border-slate-700">
          <h2 className="text-[15px] font-semibold text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-slate-900 animate-pulse"></div> ملخص التقفيل تفصيلي</h2>
          <div className="space-y-2 text-xs md:text-[15px]">
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600 dark:text-slate-400 font-medium truncate">رصيد أول المدة</span>
              <span className="font-medium shrink-0" dir="ltr">{formatNum(state.previousBalance)}</span>
            </div>
            
            {/* Inflow Breakdown */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 print:border-slate-200 dark:border-slate-700">
              <div className="flex justify-between items-center gap-2 text-[#2b7d2b] text-brand-success font-bold mb-1 pt-1">
                <span className="truncate">+ إجمالي الإيرادات (الوارد)</span>
                <span className="shrink-0" dir="ltr">{formatNum(summary.totalCashIn)}</span>
              </div>
              <div className="pr-4 space-y-1 text-slate-500 dark:text-slate-400 font-medium text-[13px]">
                <div className="flex justify-between gap-2"><span className="truncate">صافي المبيعات</span><span className="shrink-0" dir="ltr">{formatNum(summary.netSales)}</span></div>
                {summary.totalExpenseRefunds > 0 && <div className="flex justify-between gap-2"><span className="truncate">مردود مصروفات</span><span className="shrink-0" dir="ltr">{formatNum(summary.totalExpenseRefunds)}</span></div>}
              </div>
            </div>

            {/* Outflow Breakdown */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 print:border-slate-200 dark:border-slate-700">
              <div className="flex justify-between items-center gap-2 text-rose-500 font-bold mb-1 pt-1">
                <span className="truncate">- إجمالي المخصومات (المنصرف)</span>
                <span className="shrink-0" dir="ltr">{formatNum(summary.totalCashOut)}</span>
              </div>
              <div className="pr-4 space-y-1 text-slate-500 dark:text-slate-400 font-medium text-[13px]">
                {summary.totalNetworks > 0 && <div className="flex justify-between gap-2"><span className="truncate">الشبكات</span><span className="shrink-0" dir="ltr">{formatNum(summary.totalNetworks)}</span></div>}
                {summary.totalCustomerTransfers > 0 && <div className="flex justify-between gap-2"><span className="truncate">تحويلات العملاء</span><span className="shrink-0" dir="ltr">{formatNum(summary.totalCustomerTransfers)}</span></div>}
                {summary.totalCompanyPayments > 0 && <div className="flex justify-between gap-2"><span className="truncate">سداد شركات وموردين</span><span className="shrink-0" dir="ltr">{formatNum(summary.totalCompanyPayments)}</span></div>}
                {summary.generalExpensesTotal > 0 && <div className="flex justify-between gap-2"><span className="truncate">مصروفات عامة</span><span className="shrink-0" dir="ltr">{formatNum(summary.generalExpensesTotal)}</span></div>}
                {summary.totalCashDeposits > 0 && <div className="flex justify-between gap-2"><span className="truncate">إيداعات بنكية</span><span className="shrink-0" dir="ltr">{formatNum(summary.totalCashDeposits)}</span></div>}
                
                {/* Separated Expenses */}
                {summary.separatedExpenses.map(exp => (
                  <div key={exp.id} className="flex justify-between gap-2 text-purple-600 font-medium">
                    <span className="truncate">{exp.name || 'مصروف محدد'}</span>
                    <span className="shrink-0" dir="ltr">{formatNum(exp.amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2 text-[15px] font-bold text-slate-800 dark:text-slate-200">
              <span className="truncate">الرصيد الدفتري (المتوقع)</span>
              <span className="shrink-0" dir="ltr">{formatNum(summary.expectedCash)}</span>
            </div>
          </div>
        </div>
        <div className="p-4 md:p-5 bg-slate-50 dark:bg-slate-800/50/50 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-2 text-xs md:text-[15px] mb-3">
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-400 print:text-slate-600 dark:text-slate-400 truncate">النقدية الفعلية (الجرد)</span>
              <span className="font-medium shrink-0" dir="ltr">{formatNum(summary.physicalCash)}</span>
            </div>
            <div className="flex justify-between items-center gap-2 text-slate-900 dark:text-white tracking-tight font-medium">
              <span className="truncate">+ أموال معلقة لنا (تُحسب بالخزينة)</span>
              <span className="font-medium shrink-0" dir="ltr">{formatNum(summary.totalPendingOwedToUs)}</span>
            </div>
            <div className="flex justify-between items-center gap-2 text-slate-400 print:text-slate-600 dark:text-slate-400">
              <span className="truncate">- أموال معلقة علينا</span>
              <span className="font-medium shrink-0" dir="ltr">{formatNum(summary.totalPendingOwedByUs)}</span>
            </div>
          </div>
          <div className="flex justify-between items-center gap-2 text-[16px] font-bold text-slate-900 dark:text-white mb-4 pt-1">
            <span className="truncate">الرصيد الفعلي</span>
            <span className="shrink-0" dir="ltr">{formatNum(summary.actualCash)}</span>
          </div>
          <div className={`p-3 rounded-[4px] flex items-center justify-between ${
            summary.difference === 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' : summary.difference > 0 ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold border border-slate-300 dark:border-slate-600/60' : 'bg-rose-50 text-rose-700 border border-rose-200/60'
          }`}>
            <div className="flex items-center gap-2 font-bold text-[15px] md:text-base">
              {summary.difference === 0 ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
              <span>{summary.difference === 0 ? 'الخزينة مطابقة' : summary.difference > 0 ? 'يوجد زيادة' : 'يوجد عجز'}</span>
            </div>
            <div className="text-[18px] font-bold" dir="ltr">{formatNum(Math.abs(summary.difference))}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

const Input = ({ value, onChange, onBlur, type = "text", className = "", dir = "rtl", placeholder = "", list, ...props }: any) => {
  return (
    <input
      type={type}
      value={value === 0 && type === 'number' ? '' : value}
      onChange={onChange}
      onBlur={onBlur}
      onFocus={e => e.target.select()}
      placeholder={placeholder}
      dir={dir}
      list={list}
      className={`w-full bg-slate-50 dark:bg-slate-800/50/50 hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800/30 border text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700/60 rounded-[4px] px-3 py-2 outline-none focus:ring-[3px] focus:ring-brand-500/5 focus:border-slate-400 focus:bg-white dark:bg-slate-900 print:bg-white transition-all text-[14px] placeholder-slate-400 ${type === 'number' ? '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none' : ''} ${className}`}
      {...props}
    />
  );
};

const AddNameInput = ({ onAdd }: { onAdd: (name: string) => void }) => {
  const [val, setVal] = useState('');
  return (
    <div className="flex gap-2">
      <Input 
        value={val} 
        onChange={(e: any) => setVal(e.target.value)} 
        onKeyDown={(e: any) => {
          if (e.key === 'Enter') {
            e.stopPropagation();
            if (val.trim()) {
              onAdd(val.trim());
              setVal('');
            }
          }
        }} 
        placeholder="إضافة اسم جديد..." 
      />
      <button 
        onClick={() => {
          if (val.trim()) {
            onAdd(val.trim());
            setVal('');
          }
        }} 
        className="bg-brand-500 text-white border-none hover:bg-blue-700 text-white px-3 py-2 rounded-[4px] border border-slate-800 shadow-sm hover:shadow active:scale-95 hover:bg-slate-800 transition-all flex items-center justify-center shrink-0"
      >
        <Plus size={18} />
      </button>
    </div>
  );
};

const EditableTextInput = ({ value, onSave, ...props }: any) => {
  const [localVal, setLocalVal] = useState<string>(value || '');

  const stateRef = useRef({ localVal, value, onSave });
  stateRef.current = { localVal, value, onSave };

  useEffect(() => {
    if (value !== localVal) {
      setLocalVal(value || '');
    }
  }, [value]);

  useEffect(() => {
    return () => {
      const { localVal: finalVal, value: origVal, onSave: saveFn } = stateRef.current;
      if (finalVal !== origVal) {
        saveFn(finalVal);
      }
    };
  }, []);

  const handleChange = (e: any) => {
    const val = e.target.value;
    setLocalVal(val);
    onSave(val);
  };

  const handleBlur = (e: any) => {
    const val = localVal;
    if (val !== value) {
      onSave(val);
    }
    if (props.onBlur) {
      props.onBlur(e);
    }
  };

  const handleKeyDown = (e: any) => {
    if (e.key === 'Enter') {
      const val = localVal;
      if (val !== value) {
        onSave(val);
      }
      e.target.blur();
    }
    if (props.onKeyDown) {
      props.onKeyDown(e);
    }
  };

  return (
    <Input 
      value={localVal} 
      onChange={handleChange} 
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...props}
    />
  );
};

const EditableAmountInput = ({ value, onSave, ...props }: any) => {
  const [localVal, setLocalVal] = useState<string>(value !== undefined && value !== 0 ? value.toString() : value === 0 ? '0' : '');

  const stateRef = useRef({ localVal, value, onSave });
  stateRef.current = { localVal, value, onSave };

  useEffect(() => {
    const currentNumeric = localVal === '' ? 0 : Number(localVal);
    if (value !== currentNumeric) {
      setLocalVal(value !== undefined && value !== 0 ? value.toString() : value === 0 ? '0' : '');
    }
  }, [value]);

  useEffect(() => {
    return () => {
      const { localVal: finalVal, value: origVal, onSave: saveFn } = stateRef.current;
      const numeric = finalVal === '' ? '' : Number(finalVal);
      if (numeric !== origVal && !isNaN(numeric as any)) {
        saveFn(numeric);
      }
    };
  }, []);

  const handleChange = (e: any) => {
    const val = e.target.value;
    setLocalVal(val);
    
    if (val === '') {
      onSave('');
    } else {
      const numeric = Number(val);
      if (!isNaN(numeric)) {
        onSave(numeric);
      }
    }
  };

  const handleBlur = () => {
    const numeric = localVal === '' ? '' : Number(localVal);
    if (numeric !== value && !isNaN(numeric as any)) {
      onSave(numeric);
    }
  };

  const handleKeyDown = (e: any) => {
    if (e.key === 'Enter') {
      const numeric = localVal === '' ? '' : Number(localVal);
      if (numeric !== value && !isNaN(numeric as any)) {
        onSave(numeric);
      }
      e.target.blur();
    }
  };

  return (
    <Input 
      type="number" 
      value={localVal} 
      onChange={handleChange} 
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      placeholder="المبلغ" 
      className="text-left font-semibold group-hover/row:border-slate-300 dark:border-slate-600/60 !rounded-[4px]" 
      dir="ltr" 
      {...props}
    />
  );
};

const DynamicTable = ({ title, field, data, icon: Icon, colorClass, onAdd, onUpdate, onRemove, onArchive, onTogglePin, onToggleSummary, onManage, onReorder, sumTransactions, formatNum, savedNames, onSaveName }: any) => {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const safeData = data || [];
  const total = sumTransactions(safeData);
  const listId = `list-${field}`;
  
  const filteredData = useMemo(() => safeData.filter((item: any) => 
    item.name?.toString().toLowerCase().includes(deferredSearchQuery.toLowerCase()) || 
    item.amount?.toString().includes(deferredSearchQuery)
  ), [safeData, deferredSearchQuery]);

  return (
    <div className="bg-white dark:bg-slate-900 print:bg-white rounded-[1rem] shadow-sm border border-slate-200 dark:border-slate-700/60 overflow-hidden mb-6 transition-all">
      <datalist id={listId}>
        {savedNames?.map((name: string) => <option key={name} value={name} />)}
      </datalist>
      
      <div className={`flex justify-between items-center px-4 md:px-5 py-3 md:py-4 border-b border-slate-100 dark:border-slate-800 bg-transparent text-slate-800 dark:text-slate-200`}>
        <div className="flex items-center gap-2 font-bold text-base md:text-lg">
          <Icon size={22} className="opacity-80" />
          {title}
        </div>
        <div className="font-bold bg-white dark:bg-slate-900 print:bg-white/60 px-3 md:px-4 py-1 md:py-1.5 rounded-[4px] shadow-sm text-[15px] md:text-base cursor-default" dir="ltr">{formatNum(total)}</div>
      </div>
      
      {data.length > 0 && (
        <div className="px-4 md:px-5 pt-4 md:pt-5 pb-2 md:pb-3">
          <div className="relative group">
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none transition-opacity opacity-50 group-hover:opacity-100">
              <Search size={16} className="text-slate-500 dark:text-slate-400" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو المبلغ..."
              className="w-full pl-3 pr-10 py-2 pro-card dark:border-slate-700/60 rounded-[4px] text-[13px] focus:outline-none focus:ring-[3px] focus:ring-brand-500/5 focus:border-slate-400 focus:bg-white dark:bg-slate-900 print:bg-white transition-all placeholder-slate-400"
            />
          </div>
        </div>
      )}

      <div className="p-5 pt-2">
        
        {filteredData.map((item: any, index: number) => {
          const actualIndex = safeData.findIndex((d: any) => d.id === item.id);
          return (
          <div
key={item.id} 
            className="flex gap-2.5 mb-2.5 items-center group/row"
          >
            {onReorder && searchQuery === '' && (
              <div className="flex flex-col opacity-0 group-hover/row:opacity-100 transition-opacity gap-0.5">
                <button onClick={() => onReorder(item.id, 'up')} disabled={actualIndex === 0} className="text-slate-400 hover:text-slate-900 dark:text-white tracking-tight disabled:opacity-0 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 rounded">
                  <ChevronUp size={14} />
                </button>
                <button onClick={() => onReorder(item.id, 'down')} disabled={actualIndex === safeData.length - 1} className="text-slate-400 hover:text-slate-900 dark:text-white tracking-tight disabled:opacity-0 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 rounded">
                  <ChevronDown size={14} />
                </button>
              </div>
            )}
            <span className={`text-slate-300 text-xs font-bold select-none text-center ${onReorder && searchQuery === '' ? 'w-2' : 'w-4'}`}>{actualIndex + 1}</span>
            <div className="flex-1">
              <EditableTextInput 
                id={`input-${field}-name-${item.id}`}
                list={listId}
                value={item.name} 
                onSave={(val: any) => onUpdate(item.id, 'name', val)} 
                onBlur={(e: any) => onSaveName(field, e.target.value)}
                placeholder="البيان (اختر من القائمة أو اكتب)" 
                className="group-hover/row:border-slate-300 dark:border-slate-600/60 !rounded-[4px]"
              />
            </div>
            <div className="w-1/3">
              <EditableAmountInput 
                id={`input-${field}-amount-${item.id}`}
                value={item.amount} 
                onSave={(val: any) => onUpdate(item.id, 'amount', val)} 
              />
            </div>
            {onManage && (
              <button onClick={() => onManage(item)} title="إدارة الحساب وكشف الحساب" className="p-2.5 text-slate-900 dark:text-white tracking-tight hover:text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800/80 rounded-[4px] transition-all hover:scale-105 active:scale-95">
                <PlusCircle size={20} />
              </button>
            )}
            {onToggleSummary && (
              <button 
                onClick={() => onToggleSummary(item.id)} 
                title="إظهار منفصل في الملخص"
                className={`p-2.5 rounded-[4px] transition-all hover:scale-105 active:scale-95 ${item.showInSummary ? 'text-purple-600 bg-purple-50 shadow-sm' : 'text-white/70 hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50'}`}
              >
                {item.showInSummary ? <Eye size={20} /> : <EyeOff size={20} />}
              </button>
            )}
            {onTogglePin && (
              <button 
                onClick={() => onTogglePin(item.id)} 
                title="تثبيت البند ليظهر يومياً"
                className={`p-2.5 rounded-[4px] transition-all hover:scale-105 active:scale-95 ${item.isPinned ? 'text-slate-900 dark:text-white tracking-tight bg-slate-100 dark:bg-slate-800/80 shadow-sm' : 'text-white/70 hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50'}`}
              >
                <Pin size={20} className={item.isPinned ? "fill-current" : ""} />
              </button>
            )}
            {onArchive && (
              <button onClick={() => onArchive(item.id)} title="تسوية وترحيل للأرشيف" className="p-2.5 text-[#2b7d2b] text-brand-success hover:text-emerald-700 hover:bg-emerald-50 rounded-[4px] transition-all hover:scale-105 active:scale-95">
                <CheckCircle2 size={20} />
              </button>
            )}
            <button onClick={() => onRemove(item.id)} title={onArchive ? "حذف بالخطأ (بدون أرشفة)" : "حذف البند"} className="p-2.5 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-[4px] transition-all hover:scale-105 active:scale-95 opacity-50 group-hover/row:opacity-100">
              <Trash2 size={20} />
            </button>
          </div>
        )})}
        
        {data.length === 0 && (
          <div className="text-center py-10 px-4 flex flex-col items-center gap-3 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] mx-5 mb-5 border border-dashed border-slate-200 dark:border-slate-700">
            <div className="bg-white dark:bg-slate-900 print:bg-white p-4 rounded-full shadow-sm border border-slate-100 dark:border-slate-800 text-slate-300">
              <Icon size={32} strokeWidth={1.5} />
            </div>
            <div className="space-y-1">
              <p className="font-bold text-slate-600 dark:text-slate-400">لا يوجد بيانات حالياً</p>
              <p className="text-[15px] text-slate-400">لم تقم بإضافة أي بنود في هذا القسم بعد.</p>
            </div>
            <button onClick={onAdd} className="mt-2 text-[15px] font-bold text-slate-900 dark:text-white tracking-tight bg-slate-100 dark:bg-slate-800/80 px-4 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 rounded-[4px] transition-colors flex items-center gap-2">
              <Plus size={16} /> أضف أول بند <kbd className="mr-1 px-1 py-0.5 text-[9px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-400 select-none">F9</kbd>
            </button>
          </div>
        )}
        {data.length > 0 && (
          <div className="px-5 pb-5">
            <button onClick={onAdd} className="flex items-center justify-center gap-2 w-full text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:text-white text-[14px] font-medium px-4 py-2.5 rounded-[4px] border border-dashed border-slate-300 dark:border-slate-600 hover:border-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50 transition-all active:scale-95 group/btn">
              <Plus size={18} className="group-hover/btn:rotate-90 transition-transform" /> إضافة بند جديد <kbd className="mr-2 px-1.5 py-0.5 text-[10px] font-mono bg-slate-100 dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded text-slate-400 select-none">F9</kbd>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const FundManagerModal = ({ fund, field, ledgerEntries, onUpdate, onAdjustFund, onResetFund, onEditHistory, onDeleteHistory, onArchive, onClose, formatNum, showToast, companyName }: any) => {
  const [amount, setAmount] = useState<number | ''>('');
  const [note, setNote] = useState<string>('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [customDate, setCustomDate] = useState<string>(new Date().toISOString().split('T')[0]);
  
  const [editingEntry, setEditingEntry] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState<number | ''>('');
  const [editType, setEditType] = useState<'add' | 'sub'>('add');
  const [editNote, setEditNote] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  
  const [historySearchQuery, setHistorySearchQuery] = useState<string>('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | 'in' | 'out'>('all');

  // Advanced Period filters based on customer feedback
  const [startDateFilter, setStartDateFilter] = useState<string>('');
  const [endDateFilter, setEndDateFilter] = useState<string>('');
  const [resetFromStart, setResetFromStart] = useState<boolean>(false);

  // Support Arabic locale date string parsing as well as standard ISO values
  const parseToLocalDate = (dateStr: string): Date => {
    if (!dateStr) return new Date();
    
    // Check if ISO standard
    const parsed = Date.parse(dateStr);
    if (!isNaN(parsed)) {
      return new Date(parsed);
    }

    // Convert Arabic eastern numerals to western numbers
    let normalized = dateStr
      .replace(/[٠۰]/g, '0')
      .replace(/[١۱]/g, '1')
      .replace(/[٢۲]/g, '2')
      .replace(/[٣۳]/g, '3')
      .replace(/[٤۴]/g, '4')
      .replace(/[٥۵]/g, '5')
      .replace(/[٦۶]/g, '6')
      .replace(/[٧۷]/g, '7')
      .replace(/[٨۸]/g, '8')
      .replace(/[٩۹]/g, '9')
      .replace(/١/g, '1')
      .replace(/٢/g, '2')
      .replace(/٣/g, '3')
      .replace(/٤/g, '4')
      .replace(/٥/g, '5')
      .replace(/٦/g, '6')
      .replace(/٧/g, '7')
      .replace(/٨/g, '8')
      .replace(/٩/g, '9');

    normalized = normalized.replace(/[^\d/:\-,\s]/g, '');

    const parts = normalized.split(/[\/\-,\s]+/);
    if (parts.length >= 3) {
      let day = parseInt(parts[0], 10);
      let month = parseInt(parts[1], 10);
      let year = parseInt(parts[2], 10);

      if (parts[0].length === 4) {
        year = parseInt(parts[0], 10);
        month = parseInt(parts[1], 10);
        day = parseInt(parts[2], 10);
      }

      if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
        return new Date(year, month - 1, day, 12, 0, 0); 
      }
    }

    return new Date();
  };

  const isToUs = field === 'pendingFundsOwedToUs';

  // Quick preset notes
  const presetNotes = [
    "سداد دفعة نقداً",
    "تحويل بنكي / بنك الراجحي",
    "تحويل بنكي / بنك الأهلي",
    "دفع عبر الشبكة مدى",
    "خصم خاص / تسوية مالية",
    "مرتجع مبيعات وبضائع",
    "تعديل وتصحيح رصيد",
    "دفعة تحت الحساب"
  ];

  const handleResetFund = () => {
    if (window.confirm('هل أنت متأكد من تصفير هذا الحساب بالكامل وتصفية رصيد العميل؟ هذا الإجراء سيقوم بحذف كافة سجل حركات الحساب بالكامل وتصفير الرصيد.')) {
      onResetFund(field, fund.id);
      setAmount('');
      setNote('');
      showToast('تم تصفير رصيد الحساب وحذف سجل الحركات بالكامل بنجاح', 'success');
    }
  };

  const handleAdd = () => {
    if (amount && Number(amount) > 0) {
      // Create date format that matches EG system but supports the backdated day
      const dateStr = customDate 
        ? new Date(customDate + 'T' + new Date().toTimeString().split(' ')[0]).toLocaleString('ar-EG')
        : new Date().toLocaleString('ar-EG');
        
      onAdjustFund(field, fund.id, Number(amount), 'add', note, dateStr);
      setAmount('');
      setNote('');
      showToast('تم تسجيل إضافة المبلغ للحساب بنجاح', 'success');
    }
  };

  const handleSubtract = () => {
    if (amount && Number(amount) > 0) {
      const newAmount = Number(fund.amount) - Number(amount);
      const dateStr = customDate 
        ? new Date(customDate + 'T' + new Date().toTimeString().split(' ')[0]).toLocaleString('ar-EG')
        : new Date().toLocaleString('ar-EG');

      if (newAmount <= 0) {
        // If settlement reduces balance to 0, ask user or archive it directly
        onClose();
        onArchive(field, fund.id);
        showToast('تم سداد الحساب بالكامل ونقله للأرشيف التفصيلي', 'success');
      } else {
        onAdjustFund(field, fund.id, Number(amount), 'sub', note, dateStr);
        setAmount('');
        setNote('');
        showToast('تم تسجيل سداد/خصم المبلغ وتخفيض المديونية الحالية', 'success');
      }
    }
  };

  const personEntries = fund.isReset ? [] : ledgerEntries.filter((e: any) => e.description.includes(fund.name));
  
  // Process legacy entries that don't have detailed history
  const legacyEntries = personEntries.filter((pe: any) => 
    !fund.history || !fund.history.some((h: any) => h.date.split(' ')[0] === pe.date)
  ).map((pe: any) => {
    // For money owed to US: pe.type === 'in' (received cash) is a reduction (credit), pe.type === 'out' (gave cash) is an addition (debit)
    // For money owed BY US: pe.type === 'out' (paid supplier) is a reduction (debit), pe.type === 'in' (got cash) is an addition (credit)
    let effect = 0;
    let isDebit = false;
    let isCredit = false;

    if (isToUs) {
      if (pe.type === 'in') { // Received cash from customer
        effect = -pe.amount;
        isCredit = true;
      } else { // Gave cash/value to customer
        effect = pe.amount;
        isDebit = true;
      }
    } else {
      if (pe.type === 'out') { // Paid the supplier
        effect = -pe.amount;
        isDebit = true;
      } else { // Got goods/value from supplier
        effect = pe.amount;
        isCredit = true;
      }
    }

    return {
      id: pe.id,
      date: pe.date,
      description: pe.description + ' (سجل مجمع للدفتر)',
      type: pe.type,
      amount: pe.amount,
      note: '',
      isLegacy: true,
      effect,
      isDebit,
      isCredit
    };
  });

  const detailedHistorySum = (fund.history || []).reduce((acc: number, h: any) => {
    return acc + (h.type === 'add' ? h.amount : h.type === 'sub' ? -h.amount : 0);
  }, 0);

  const legacyNet = legacyEntries.reduce((sum: number, le: any) => sum + le.effect, 0);

  // Total recorded net balance from detailed history and legacy
  const totalRecordedSum = round2(detailedHistorySum + legacyNet);

  // Discrepancy with the current total balance
  const openingBalance = round2(Number(fund.amount || 0) - totalRecordedSum);

  // Opening / Starting entry
  const openingEntry = {
    id: 'opening-baseline',
    date: fund.history && fund.history.length > 0 ? fund.history[0].date : (fund.date || new Date().toLocaleDateString('ar-EG')),
    description: 'رصيد سابق / افتتاحي',
    type: 'neutral',
    amount: Math.abs(openingBalance),
    note: 'الرصيد الابتدائي المقيد للحساب لتطابق الإجماليات وعمليات التصفير والتدقيق المالي المحقق',
    isLegacy: false,
    isOpening: true,
    effect: openingBalance,
    isDebit: isToUs ? (openingBalance >= 0) : (openingBalance < 0),
    isCredit: isToUs ? (openingBalance < 0) : (openingBalance >= 0),
  };

  const liveHistoryEntries = (fund.history || []).map((h: any) => {
    const effect = h.type === 'add' ? h.amount : h.type === 'sub' ? -h.amount : 0;
    return {
      id: h.id,
      date: h.date,
      description: h.type === 'add' ? 'إضافة مبلغ' : h.type === 'sub' ? 'خصم / سداد مبلغ' : 'رصيد افتتاحي',
      type: h.type === 'add' ? 'in' : h.type === 'sub' ? 'out' : 'neutral',
      amount: h.amount,
      note: h.note || '',
      isLegacy: false,
      effect,
      isDebit: h.type === 'add',
      isCredit: h.type === 'sub'
    };
  });

  const historyEntries = [
    openingEntry,
    ...legacyEntries,
    ...liveHistoryEntries
  ];

  // Sort chronological ascending to calculate running balance correctly
  const sortedHistoryEntries = [...historyEntries].sort((a, b) => {
    const da = parseToLocalDate(a.date).getTime();
    const db = parseToLocalDate(b.date).getTime();
    return da - db;
  });

  // Calculate bound dates for filter
  const filterFrom = startDateFilter ? new Date(startDateFilter + 'T00:00:00') : null;
  const filterTo = endDateFilter ? new Date(endDateFilter + 'T23:59:59') : null;

  // Split history based on Date selection
  const prePeriodEntries: any[] = [];
  const inPeriodEntries: any[] = [];

  sortedHistoryEntries.forEach((e: any) => {
    const entryDate = parseToLocalDate(e.date);
    if (filterFrom && entryDate < filterFrom) {
      prePeriodEntries.push(e);
    } else if (!filterTo || entryDate <= filterTo) {
      inPeriodEntries.push(e);
    }
  });

  const prePeriodNetEffect = prePeriodEntries.reduce((acc, curr) => acc + curr.effect, 0);

  // If "Reset Balance to Zero" is activated, cumulative tracking starts completely fresh from 0.00
  const startingPeriodBalance = (filterFrom && resetFromStart) ? 0 : prePeriodNetEffect;

  // Let's compute running balances on inside-period entries starting from the baseline
  let runningBalRaw = startingPeriodBalance;
  const computedInPeriodEntries = inPeriodEntries.map((e: any) => {
    runningBalRaw = round2(runningBalRaw + e.effect);
    return {
      ...e,
      runningBalance: runningBalRaw
    };
  });

  // Calculate legacySum and overall stats for raw history
  const legacySum = round2(legacyEntries.reduce((acc: number, item: any) => acc + item.amount, 0));
  const totalIn = round2((fund.history || []).filter((h: any) => h.type === 'add').reduce((acc: number, h: any) => acc + h.amount, 0));
  const totalOut = round2((fund.history || []).filter((h: any) => h.type === 'sub').reduce((acc: number, h: any) => acc + h.amount, 0));

  // Perform search & filters on the filtered historical subset
  const filteredHistory = computedInPeriodEntries.filter((e: any) => {
    const matchesSearch = 
      e.description.toLowerCase().includes(historySearchQuery.toLowerCase()) || 
      e.note.toLowerCase().includes(historySearchQuery.toLowerCase()) || 
      e.amount.toString().includes(historySearchQuery);
      
    const matchesFilter = 
      historyTypeFilter === 'all' || 
      (historyTypeFilter === 'in' && e.type === 'in') || 
      (historyTypeFilter === 'out' && e.type === 'out');
      
    return matchesSearch && matchesFilter;
  });

  // Period-specific statistics
  const periodInflow = inPeriodEntries
    .filter((e) => e.type === 'in' || e.type === 'add')
    .reduce((sum, e) => sum + e.amount, 0);

  const periodOutflow = inPeriodEntries
    .filter((e) => e.type === 'out' || e.type === 'sub')
    .reduce((sum, e) => sum + e.amount, 0);

  const periodEndingBalance = computedInPeriodEntries.length > 0
    ? computedInPeriodEntries[computedInPeriodEntries.length - 1].runningBalance
    : startingPeriodBalance;

  const handleCopy = () => {
    const text = `كشف حساب مالي تفصيلي لفترة محددة: ${fund.name}\n` +
      `نوع الحساب: ${isToUs ? 'ذمم مدينة (أموال لنا في السوق)' : 'ذمم دائنة (أموال معلقة علينا للغير)'}\n` +
      `الفترة الزمنية: من ${startDateFilter || 'البداية'} إلى ${endDateFilter || 'الآن'}\n` +
      `الرصيد الافتتاحي المقيد لبداية الفترة: ${formatNum(startingPeriodBalance)}\n` +
      `إجمالي الزيادات في الفترة (+): ${formatNum(periodInflow)}\n` +
      `إجمالي الخصومات في الفترة (-): ${formatNum(periodOutflow)}\n` +
      `رصيد نهاية الفترة الختامي: ${formatNum(periodEndingBalance)}\n\n` +
      `سجل الحركات التفصيلية:\n` +
      [...computedInPeriodEntries].reverse().map((e: any) => `${e.date} | ${e.type === 'in' ? 'إضافة (+)' : e.type === 'out' ? 'خصم (-)' : 'افتتاحي'} | الحركة: ${e.description} | الملاحظة: ${e.note || 'بلا'} | الرصيد: ${formatNum(e.amount)} | الإجمالي المتراكم: ${formatNum(e.runningBalance)}`).join('\n');
      
    navigator.clipboard.writeText(text);
    showToast('تم نسخ كشف الحساب والتقرير للحافظة بنجاح', 'success');
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      const headingTitle = isToUs ? 'كشف حساب مالي - ديون مستحقة لنا (مدين)' : 'كشف حساب مالي - ديون مستحقة علينا للغير (دائن)';
      const periodStr = `${startDateFilter || 'البداية'} إلى ${endDateFilter || 'الآن'}`;
      
      const statsBlock = `
        <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 15px; margin-bottom: 25px; font-family: sans-serif;">
          <div style="border: 1px solid #ddd; padding: 12px; border-radius: 4px; text-align: center; background-color: #fbfbfb;">
            <div style="font-size: 11px; color: #666; margin-bottom: 4px;">رصيد بداية الفترة</div>
            <div style="font-size: 16px; font-weight: bold; color: #444;">${formatNum(startingPeriodBalance)}</div>
          </div>
          <div style="border: 1px solid #ddd; padding: 12px; border-radius: 4px; text-align: center; background-color: #f6fff6; border-color: #c2ecc2;">
            <div style="font-size: 11px; color: #2e7d32; margin-bottom: 4px;">إجمالي الإضافات خلال الفترة (+)</div>
            <div style="font-size: 16px; font-weight: bold; color: #2e7d32;">${formatNum(periodInflow)}</div>
          </div>
          <div style="border: 1px solid #ddd; padding: 12px; border-radius: 4px; text-align: center; background-color: #fff6f6; border-color: #fcc2c2;">
            <div style="font-size: 11px; color: #c62828; margin-bottom: 4px;">إجمالي الخصومات خلال الفترة (-)</div>
            <div style="font-size: 16px; font-weight: bold; color: #c62828;">${formatNum(periodOutflow)}</div>
          </div>
          <div style="border: 1px solid #1e3a8a; padding: 12px; border-radius: 4px; text-align: center; background-color: #eff6ff; border-color: #bfdbfe;">
            <div style="font-size: 11px; color: #1e3a8a; margin-bottom: 4px;">رصيد نهاية الفترة الختامي</div>
            <div style="font-size: 18px; font-weight: bold; color: #1e3a8a;">${formatNum(periodEndingBalance)}</div>
          </div>
        </div>
      `;
      
      printWindow.document.write(`
        <html dir="rtl">
          <head>
            <title>كشف حساب مالي تفصيلي لفترة - ${fund.name}</title>
            <style>
              body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 30px; color: #333; line-height: 1.5; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; }
              th, td { border: 1px solid #eee; padding: 10px 12px; text-align: right; }
              th { background-color: #f7f9fa; color: #495057; font-weight: bold; }
              .header-section { display: flex; justify-content: space-between; border-bottom: 3px double #000; padding-bottom: 15px; margin-bottom: 25px; }
              .header-title { font-size: 20px; font-weight: bold; margin: 0; color: #111; }
              .header-meta { font-size: 13px; color: #666; text-align: left; }
              .running-bal { font-weight: bold; color: #0056b3; }
              .badge { display: inline-block; padding: 2px 8px; font-size: 11px; font-weight: bold; border-radius: 3px; }
              .badge-in { background-color: #e8f5e9; color: #2e7d32; }
              .badge-out { background-color: #ffebee; color: #c62828; }
              .footer-signature { display: flex; justify-content: space-between; margin-top: 60px; border-top: 1px solid #eee; padding-top: 20px; }
              .signature-box { text-align: center; width: 40%; }
              .signature-line { height: 1px; width: 150px; border-bottom: 1px dashed #aaa; margin: 25px auto 5px auto; }
              @media print {
                body { padding: 0; }
                .no-print { display: none; }
              }
            </style>
          </head>
          <body>
            <div class="header-section">
              <div>
                <div class="header-title">${headingTitle}</div>
                <div style="font-size: 16px; font-weight: 600; margin-top: 5px; color: #444;">صاحب الحساب: ${fund.name}</div>
                <div style="font-size: 12px; color: #777; margin-top: 3px;">فترة كشف الحساب: ${periodStr}</div>
              </div>
              <div class="header-meta">
                <div>تاريخ الطباعة: ${new Date().toLocaleDateString('ar-EG')}</div>
                <div style="font-size: 16px; font-weight: bold; color: #111; margin-top: 5px; text-align: left;">الرصيد الكلي الحالي: <span dir="ltr">${formatNum(fund.amount)}</span></div>
              </div>
            </div>

            ${statsBlock}
            
            <h3 style="border-bottom: 1px solid #eee; padding-bottom: 8px; margin-top: 25px; font-size: 16px;">سجل حركات الحساب التفصيلية للفترة المحددة</h3>
            <table>
              <thead>
                <tr>
                  <th style="width: 5%;">#</th>
                  <th style="width: 20%;">التاريخ والوقت</th>
                  <th>البيان المالي لحركة الحساب</th>
                  <th style="width: 15%; text-align: left;">عليه (مدين)</th>
                  <th style="width: 15%; text-align: left;">له (دائن)</th>
                  <th style="width: 15%; text-align: left;">الرصيد المتراكم</th>
                </tr>
              </thead>
              <tbody>
                ${computedInPeriodEntries.map((e: any, idx: number) => {
                  const isDebit = isToUs ? (e.type === 'in' || e.type === 'add') : (e.type === 'out' || e.type === 'sub');
                  const isCredit = isToUs ? (e.type === 'out' || e.type === 'sub') : (e.type === 'in' || e.type === 'add');
                  return `
                    <tr>
                      <td>${idx + 1}</td>
                      <td>${e.date}</td>
                      <td>
                        <div><strong>${e.description}</strong></div>
                        ${e.note ? `<div style="font-size: 11px; color: #666; margin-top: 1px;">• ملاحظة: ${e.note}</div>` : ''}
                      </td>
                      <td dir="ltr" style="text-align: left; font-family: monospace; ${isDebit ? 'color: #15803d; font-weight: bold;' : 'color: #94a3b8;'}">${isDebit ? formatNum(e.amount) : '-'}</td>
                      <td dir="ltr" style="text-align: left; font-family: monospace; ${isCredit ? 'color: #b91c1c; font-weight: bold;' : 'color: #94a3b8;'}">${isCredit ? formatNum(e.amount) : '-'}</td>
                      <td dir="ltr" class="running-bal" style="text-align: left; font-family: monospace; font-weight: bold; color: #1e3a8a;">${formatNum(e.runningBalance)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>

            <div class="footer-signature">
              <div class="signature-box">
                <div>توقيع مراجع الحسابات ومسؤول الخزينة</div>
                <div class="signature-line"></div>
              </div>
              <div class="signature-box">
                <div>توقيع صاحب المديونية / الطرف الآخر</div>
                <div class="signature-line"></div>
              </div>
            </div>

            <script>window.print();</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const SecurityStamp = () => (
    <div className="relative w-24 h-24 border-[3px] border-amber-600/30 rounded-full flex flex-col items-center justify-center p-2 text-center select-none rotate-6 opacity-85 hover:opacity-100 transition-opacity">
      <div className="absolute inset-0.5 border border-dashed border-amber-600/40 rounded-full"></div>
      <CheckCircle2 size={14} className="text-amber-600 mb-0.5" />
      <span className="text-[7.5px] font-black text-amber-700 tracking-tight block">مستند معتمد</span>
      <span className="text-[7px] text-slate-500 font-bold block scale-90 mt-0.5">{(companyName || 'مؤسستنا التجارية').slice(0, 20)}</span>
      <span className="text-[6px] text-amber-600 font-bold block mt-0.5 uppercase tracking-widest font-mono">SEAL-SECURE</span>
    </div>
  );

  const handleExportPDF = async () => {
    setIsGeneratingPdf(true);
    showToast('جاري توليد ملف الـ PDF عالي الجودة...', 'success');
    try {
      const element = document.getElementById('account-statement-pdf-target');
      if (!element) {
        throw new Error("Target element not found");
      }
      
      const dataUrl = await toPng(element, {
        quality: 1.0,
        backgroundColor: '#ffffff',
        pixelRatio: 3,
        style: {
          transform: 'none',
        }
      });
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });
      
      const imgWidth = pdfWidth;
      const imgHeight = (img.naturalHeight * pdfWidth) / img.naturalWidth;
      
      let heightLeft = imgHeight;
      let position = 0;
      
      pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pdfHeight;
      
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
        heightLeft -= pdfHeight;
      }
      
      pdf.save(`كشف_حساب_${fund.name}_${new Date().toISOString().slice(0, 10)}.pdf`);
      showToast('تم تحميل كشف الحساب كـ PDF رسمي بنجاح', 'success');
    } catch (err) {
      console.error("PDF generation error:", err);
      showToast('فشل توليد ملف الـ PDF. يرجى المحاولة لاحقاً', 'error');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: "100%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[150] bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden print:bg-white print:text-black print:p-0 selection:bg-slate-200 dark:selection:bg-slate-800/50"
    >
      <div className="bg-white dark:bg-slate-900 w-full h-full flex flex-col shadow-none border-0 transition-all">
        {/* Header Modal */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/80 dark:bg-slate-900/50 backdrop-blur-md">
          <div className="flex flex-col gap-1">
            <h3 className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-2 text-lg">
              <Calculator size={22} className="text-amber-600" /> 
              إدارة كشف حساب: {fund.name}
            </h3>
            <span className={`text-xs font-bold inline-block max-w-fit px-2.5 py-1 rounded-[4px] ${isToUs ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/40' : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-100 dark:border-amber-900/40'}`}>
              {isToUs ? 'ذمم مدينة (أموال لنا بالخارج)' : 'ذمم دائنة (أموال معلقة مستحقة للغير)'}
            </span>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[8px] transition-colors flex items-center gap-1.5 text-sm font-bold">
            <ArrowRight size={18} /> رجوع
          </button>
        </div>
        
        {/* Split container */}
        <div className="flex-1 overflow-hidden flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
          
          {/* Right column: Interactive control panel and entries (55% width) */}
          <div className="flex-1 lg:max-w-[55%] h-full overflow-y-auto p-6 space-y-6 border-l border-slate-200 dark:border-slate-850">
          
          {/* Section: Interactive Date Range Filtering */}
          <div className="bg-slate-50 dark:bg-slate-800/20 p-4 rounded-[12px] border border-slate-200 dark:border-slate-800 space-y-3.5 print:hidden">
            <div className="text-xs font-black text-indigo-600 dark:text-indigo-450 flex items-center gap-1.5 uppercase tracking-wider">
              <span>📅 مرشحات وتصفية الفترة الزمنية للحساب</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">من تاريخ:</label>
                <input 
                  type="date" 
                  value={startDateFilter} 
                  onChange={(e) => setStartDateFilter(e.target.value)} 
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-[6px] px-3 py-1.5 text-xs outline-none font-bold text-slate-800 dark:text-slate-200 focus:border-indigo-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">إلى تاريخ:</label>
                <input 
                  type="date" 
                  value={endDateFilter} 
                  onChange={(e) => setEndDateFilter(e.target.value)} 
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-[6px] px-3 py-1.5 text-xs outline-none font-bold text-slate-800 dark:text-slate-200 focus:border-indigo-500 transition-colors"
                />
              </div>
              <div className="flex items-center gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 p-2.5 rounded-[6px] self-end h-[34px]">
                <input 
                  type="checkbox" 
                  id="reset-from-start-checkbox"
                  checked={resetFromStart} 
                  onChange={(e) => setResetFromStart(e.target.checked)} 
                  className="w-4 h-4 text-indigo-600 border-slate-300 rounded cursor-pointer accent-indigo-600"
                />
                <label htmlFor="reset-from-start-checkbox" className="text-xs font-bold text-slate-705 dark:text-slate-300 cursor-pointer select-none">
                  تصفير الرصيد من بداية المدة المحددة
                </label>
              </div>
            </div>
          </div>

          {/* Section: Advanced Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-[10px] border border-slate-200 dark:border-slate-800/80 text-center flex flex-col justify-between shadow-sm">
              <span className="text-xs text-slate-500 dark:text-slate-450 font-extrabold mb-1 block">رصيد أول الفترة</span>
              <span className="text-lg font-black text-slate-700 dark:text-slate-200" dir="ltr">{formatNum(startingPeriodBalance)}</span>
            </div>
            
            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-[10px] border border-emerald-100 dark:border-emerald-950/40 text-center flex flex-col justify-between shadow-sm">
              <span className="text-xs text-emerald-700 dark:text-emerald-450 font-extrabold mb-1 block">مضاف الفترة (+)</span>
              <span className="text-lg font-black text-emerald-600 dark:text-emerald-400" dir="ltr">{formatNum(periodInflow)}</span>
            </div>
            
            <div className="bg-rose-50/50 dark:bg-rose-950/20 p-4 rounded-[10px] border border-rose-100 dark:border-rose-950/40 text-center flex flex-col justify-between shadow-sm">
              <span className="text-xs text-rose-700 dark:text-rose-450 font-extrabold mb-1 block">مسدد الفترة (-)</span>
              <span className="text-lg font-black text-rose-600 dark:text-rose-400" dir="ltr">{formatNum(periodOutflow)}</span>
            </div>

            <div className="bg-indigo-50/40 dark:bg-indigo-950/20 p-4 rounded-[10px] border border-indigo-200/60 dark:border-indigo-900/40 text-center flex flex-col justify-between shadow-sm">
              <span className="text-xs text-indigo-700 dark:text-indigo-400 font-extrabold mb-1 block">رصيد الفترة الختامي</span>
              <span className="text-lg font-black text-indigo-700 dark:text-indigo-400" dir="ltr">{formatNum(periodEndingBalance)}</span>
            </div>
          </div>

          {/* Section: Save/Update Form */}
          <div className="bg-slate-50 dark:bg-slate-800/30 rounded-[10px] p-4 border border-slate-200 dark:border-slate-800">
            <h4 className="font-bold text-sm text-slate-700 dark:text-slate-200 mb-3 flex items-center gap-1.5">
              <Activity size={16} className="text-indigo-500" />
              تسجيل عملية حركة مالية جديدة على الحساب
            </h4>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              {/* Field: Amount */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">المبلغ المطلوب</label>
                <Input 
                  type="number" 
                  value={amount} 
                  onChange={(e: any) => setAmount(e.target.value === '' ? '' : Number(e.target.value))} 
                  placeholder="0.00" 
                  className="text-center font-bold text-base w-full rounded-[6px]"
                  dir="ltr"
                />
              </div>

              {/* Field: Date Picker */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1 justify-between">
                  <span>تاريخ الحركة المالي</span>
                  <span className="text-[10px] text-slate-400 font-normal">(اختياري للرجعي)</span>
                </label>
                <input 
                  type="date" 
                  value={customDate} 
                  onChange={(e) => setCustomDate(e.target.value)} 
                  className="pro-card w-full rounded-[6px] border-slate-200 dark:border-slate-700/60 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              {/* Field: Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">البيان / تفصيل السداد</label>
                <div className="relative">
                  <Input 
                    type="text" 
                    value={note} 
                    onChange={(e: any) => setNote(e.target.value)} 
                    placeholder="سبب الحركة أو الملاحظة..." 
                    className="w-full text-xs rounded-[6px]"
                    list="modal-notes-presets"
                  />
                  <datalist id="modal-notes-presets">
                    {presetNotes.map((preset, idx) => <option key={preset} value={preset} />)}
                  </datalist>
                </div>
              </div>
            </div>

            {/* Quick Presets Buttons row */}
            <div className="mt-3 flex flex-wrap gap-1 items-center">
              <span className="text-[10px] text-slate-400 font-bold ml-1.5">مقترحات شائعة:</span>
              {presetNotes.slice(0, 4).map((preset) => (
                <button
                  key={preset}
                  onClick={() => setNote(preset)}
                  className="text-[10px] px-2 py-1 bg-white dark:bg-slate-800 hover:bg-slate-100 border border-slate-200 dark:border-slate-700 rounded text-slate-600 dark:text-slate-300 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Form Submit buttons */}
            <div className="mt-4 flex gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button 
                onClick={handleAdd} 
                disabled={!amount} 
                className="flex-1 btn-success text-white py-2 px-4 rounded-[6px] font-bold text-sm hover:bg-emerald-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Plus size={16} /> إضافة للحساب (زيادة الدين)
              </button>
              <button 
                onClick={handleSubtract} 
                disabled={!amount} 
                className="flex-1 bg-red-600 text-white py-2 px-4 rounded-[6px] font-bold text-sm hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 size={16} /> خصم / استلام سداد عميل (-)
              </button>
            </div>
          </div>

          {/* Section: Interactive Search & Search Filter table */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
              <h4 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 text-base">
                <BookOpen size={18} className="text-slate-600 dark:text-slate-400" />
                سجل كافة الحركات المالية المفصلة
              </h4>
              
              <div className="flex items-center gap-2">
                <button onClick={handleCopy} className="text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-750 px-3 py-1.5 rounded-[6px] text-sm font-bold transition-colors flex items-center gap-1">
                  <Copy size={15} /> نسخ التقرير
                </button>
                <button onClick={handlePrint} className="text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/30 px-3 py-1.5 rounded-[6px] text-sm font-bold transition-colors flex items-center gap-1 border border-blue-100 dark:border-blue-900/10">
                  <Printer size={15} /> طباعة كشف منسق
                </button>
                <button 
                  onClick={handleExportPDF} 
                  disabled={isGeneratingPdf} 
                  className="text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 px-3 py-1.5 rounded-[6px] text-sm font-bold transition-colors flex items-center gap-1 border border-emerald-100 dark:border-emerald-900/10 disabled:opacity-50"
                >
                  <Download size={15} /> {isGeneratingPdf ? 'جاري تصدير PDF...' : 'تصدير كـ PDF'}
                </button>
                <button onClick={handleResetFund} className="text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/30 px-3 py-1.5 rounded-[6px] text-sm font-bold transition-colors flex items-center gap-1 border border-rose-100 dark:border-rose-900/10" title="تصفير الحساب">
                  <RotateCcw size={15} /> تصفير الحساب
                </button>
              </div>
            </div>

            {/* Interactive Filters and Inline Search */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none opacity-50">
                  <Search size={14} className="text-slate-500" />
                </div>
                <Input 
                  type="text" 
                  value={historySearchQuery} 
                  onChange={(e) => setHistorySearchQuery(e.target.value)} 
                  placeholder="ابحث بالحركة، ملاحظات، أو مبلغ محدد..." 
                  className="w-full pl-3 pr-8 py-1.5 rounded-[6px] text-xs"
                />
              </div>

              <div className="flex rounded-[6px] overflow-hidden border border-slate-200 dark:border-slate-800 self-start text-xs font-bold leading-normal shrink-0">
                <button 
                  onClick={() => setHistoryTypeFilter('all')} 
                  className={`px-3 py-1.5 transition-colors ${historyTypeFilter === 'all' ? 'bg-indigo-650 text-white bg-indigo-600' : 'bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-600 dark:text-slate-400'}`}
                >
                  الكل
                </button>
                <button 
                  onClick={() => setHistoryTypeFilter('in')} 
                  className={`px-3 py-1.5 transition-colors border-r border-l border-slate-200 dark:border-slate-800 ${historyTypeFilter === 'in' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-600 dark:text-slate-400'}`}
                >
                  الزيادات (+)
                </button>
                <button 
                  onClick={() => setHistoryTypeFilter('out')} 
                  className={`px-3 py-1.5 transition-colors ${historyTypeFilter === 'out' ? 'bg-red-600 text-white' : 'bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-600 dark:text-slate-400'}`}
                >
                  الخصومات (-)
                </button>
              </div>
            </div>

            {/* Table Container structured scrollable */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-[10px] overflow-hidden bg-white dark:bg-slate-900 shadow-sm max-h-[35vh] overflow-y-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
                  <tr>
                    <th className="p-3 font-semibold text-center w-12">#</th>
                    <th className="p-3 font-semibold w-36">التاريخ والوقت</th>
                    <th className="p-3 font-semibold">تفاصيل الكشف المالي</th>
                    <th className="p-3 font-semibold text-left w-24">عليه (مدين)</th>
                    <th className="p-3 font-semibold text-left w-24">له (دائن)</th>
                    <th className="p-3 font-semibold text-left w-28">الرصيد</th>
                    <th className="p-3 font-semibold text-center w-20">تعديل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {[...filteredHistory].reverse().map((entry: any, idx: number) => {
                    const isDebit = entry.isDebit;
                    const isCredit = entry.isCredit;
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 last:border-0 transition-colors">
                        <td className="p-3 text-center text-xs font-semibold text-slate-400 select-none">
                          {filteredHistory.length - idx}
                        </td>
                        <td className="p-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {entry.date}
                        </td>
                        <td className="p-3 text-xs">
                          <div className="font-bold text-slate-800 dark:text-slate-200">{entry.description}</div>
                          {entry.note ? (
                            <span className="text-slate-500 dark:text-slate-400 mt-1 block px-2 py-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-[4px] max-w-fit font-medium">
                              • {entry.note}
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3 font-semibold text-left whitespace-nowrap" dir="ltr">
                          {editingEntry === entry.id ? (
                            <select 
                              value={editType} 
                              onChange={(e: any) => setEditType(e.target.value)}
                              className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[4px] px-2 py-1 text-xs outline-none font-bold text-slate-800 dark:text-slate-200"
                            >
                              <option value="add">إضافة (+)</option>
                              <option value="sub">خصم (-)</option>
                            </select>
                          ) : (
                            isDebit ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                {formatNum(entry.amount)}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700">-</span>
                            )
                          )}
                        </td>
                        
                        <td className="p-3 font-semibold text-left whitespace-nowrap" dir="ltr">
                          {editingEntry === entry.id ? (
                            <input 
                              type="number" 
                              value={editAmount} 
                              onChange={(e: any) => setEditAmount(e.target.value === '' ? '' : Number(e.target.value))}
                              className="w-20 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[4px] px-1.5 py-1 text-xs outline-none text-left font-bold text-slate-800 dark:text-slate-200"
                              placeholder="0.00"
                            />
                          ) : (
                            isCredit ? (
                              <span className="text-rose-600 dark:text-rose-400 font-bold">
                                {formatNum(entry.amount)}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-700">-</span>
                            )
                          )}
                        </td>

                        <td className="p-3 font-bold text-left text-xs whitespace-nowrap text-blue-600 dark:text-blue-400" dir="ltr">
                          {editingEntry === entry.id ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            formatNum(entry.runningBalance)
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-3 text-center whitespace-nowrap">
                          {editingEntry === entry.id ? (
                            <div className="flex items-center gap-1.5 justify-center">
                              <button 
                                onClick={() => {
                                  if (editAmount && Number(editAmount) > 0) {
                                    onEditHistory(field, fund.id, entry.id, Number(editAmount), editType, editNote);
                                    setEditingEntry(null);
                                    showToast('تم تعديل الحركة وحفظ البيانات المحدثة', 'success');
                                  }
                                }}
                                className="text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 p-1 rounded-[4px] transition-colors"
                                title="حفظ"
                              >
                                <Check size={14} />
                              </button>
                              <button 
                                onClick={() => setEditingEntry(null)}
                                className="text-slate-400 hover:text-slate-600 bg-slate-50 hover:bg-slate-100 p-1 rounded-[4px] transition-colors"
                                title="إلغاء التعديل"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            (!entry.isLegacy && !entry.isOpening) ? (
                              <div className="flex items-center gap-1.5 justify-center opacity-40 group-hover:opacity-100 hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => {
                                    setEditingEntry(entry.id);
                                    setEditAmount(entry.amount);
                                    setEditType(entry.type === 'in' ? 'add' : 'sub');
                                    setEditNote(entry.note || '');
                                  }}
                                  className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded"
                                  title="تعديل هذا القيد"
                                >
                                  <Edit2 size={13} />
                                </button>
                                <button 
                                  onClick={() => {
                                    if(window.confirm('هل أنت متأكد من حذف هذه الحركة؟')) {
                                      onDeleteHistory(field, fund.id, entry.id);
                                      showToast('تمت إزالة الحركة بالكامل بنجاح', 'success');
                                    }
                                  }}
                                  className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded"
                                  title="حذف القيد"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-bold">-</span>
                            )
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  
                  {filteredHistory.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center p-8 bg-slate-50/50 dark:bg-slate-900">
                        <div className="flex flex-col items-center justify-center text-slate-400 gap-2">
                          <History size={36} className="opacity-40" />
                          <span className="font-bold text-slate-500">لم يتم العثور على أي حركات متطابقة للبحث بالتفصيل</span>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

          </div>

        </div>

        {/* Left column: Live A4 PDF preview (45% width) */}
          <div className="hidden lg:flex lg:w-[45%] h-full bg-slate-100 dark:bg-slate-900/40 p-6 overflow-y-auto flex-col items-center gap-4 print:hidden shrink-0">
             <div className="w-full max-w-[500px] flex justify-between items-center bg-transparent shrink-0">
               <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 uppercase tracking-wider">
                 <span>📄 معاينة كشف الحساب المباشر المعتمد (A4)</span>
               </span>
               <button 
                 onClick={handleExportPDF}
                 disabled={isGeneratingPdf}
                 className="bg-emerald-650 hover:bg-emerald-700 bg-emerald-600 text-white border-none py-1.5 px-3.5 rounded-[6px] text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
               >
                 {isGeneratingPdf ? 'جاري تصدير PDF...' : <><Download size={13} /> تحميل كـ PDF معتمد</>}
               </button>
             </div>
             
             {/* Scaled viewport container */}
             <div className="w-full flex justify-center items-start overflow-y-auto overflow-x-hidden flex-1 py-4">
               <div className="origin-top shrink-0" style={{ transform: 'scale(0.60)', width: '794px', height: `${1123 * 0.60}px`, marginBottom: `${-1123 * 0.40}px` }}>
                 <div className="w-[794px] min-h-[1123px] bg-white text-slate-950 p-10 relative flex flex-col justify-between border border-slate-300 text-right shrink-0" style={{ direction: 'rtl' }} id="account-statement-pdf-target">
                   <div>
                     {/* Company Banner & Letterhead */}
                     <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5 mb-6">
                       <div className="flex items-center gap-3">
                         {/* Modern elegant geometric badge */}
                         <div className="w-12 h-12 bg-slate-900 text-white flex items-center justify-center rounded-[4px] shadow-sm select-none">
                           <Layers size={22} className="text-amber-500" />
                         </div>
                         <div>
                           <div className="text-lg font-black text-slate-900 tracking-tight leading-none">{companyName || 'مؤسسة أعمالي التجارية'}</div>
                           <div className="text-[10px] text-slate-500 font-extrabold mt-1">قسم التدقيق والمراجعة المالية للذمم</div>
                         </div>
                       </div>
                       <div className="text-left">
                         <h2 className="text-xl font-black text-slate-900 leading-none">كشف حساب مالي تفصيلي</h2>
                         <div className="text-[10px] text-slate-500 font-bold mt-2">تاريخ الإصدار: {new Date().toLocaleDateString('ar-EG')}</div>
                         <div className="text-[10px] text-slate-500 font-mono mt-1">REF-ID: REF-{fund.id.slice(0, 6).toUpperCase()}</div>
                       </div>
                     </div>

                     {/* Customer Information Cards */}
                     <div className="grid grid-cols-2 gap-4 mb-6">
                       <div className="bg-slate-50 p-4 rounded-[4px] border border-slate-200">
                         <span className="text-[10px] font-black text-slate-400 block mb-1">بيانات صاحب الحساب / العميل</span>
                         <div className="text-sm font-black text-slate-800">{fund.name}</div>
                         <span className="text-[10px] text-slate-500 mt-1 block">الحالة الحالية: {isToUs ? 'ذمم مدينة (لنا)' : 'ذمم دائنة (علينا)'}</span>
                       </div>
                       <div className="bg-slate-50 p-4 rounded-[4px] border border-slate-200 text-left">
                         <span className="text-[10px] font-black text-slate-400 block mb-1">فترة تصفية الحساب</span>
                         <div className="text-xs font-bold text-slate-800">
                           {startDateFilter ? `من: ${startDateFilter}` : 'من: بداية القيد الأول'}
                         </div>
                         <div className="text-xs font-bold text-slate-800 mt-1">
                           {endDateFilter ? `إلى: ${endDateFilter}` : 'إلى: تاريخ اليوم'}
                         </div>
                       </div>
                     </div>

                     {/* Key Period Financial Totals Grid */}
                     <div className="grid grid-cols-4 gap-3 mb-6 bg-slate-900 text-white p-4 rounded-[4px] shadow-sm">
                       <div className="text-center">
                         <span className="text-[9px] text-slate-400 font-bold block mb-1">رصيد أول المدة</span>
                         <span className="text-sm font-black" dir="ltr">{formatNum(startingPeriodBalance)}</span>
                       </div>
                       <div className="text-center border-r border-slate-700">
                         <span className="text-[9px] text-slate-400 font-bold block mb-1">مضاف الفترة (+)</span>
                         <span className="text-sm font-black text-emerald-400" dir="ltr">{formatNum(periodInflow)}</span>
                       </div>
                       <div className="text-center border-r border-slate-700">
                         <span className="text-[9px] text-slate-400 font-bold block mb-1">مسدد الفترة (-)</span>
                         <span className="text-sm font-black text-rose-400" dir="ltr">{formatNum(periodOutflow)}</span>
                       </div>
                       <div className="text-center border-r border-slate-700">
                         <span className="text-[9px] text-indigo-300 font-black block mb-1">الرصيد الختامي</span>
                         <span className="text-sm font-black text-amber-300" dir="ltr">{formatNum(periodEndingBalance)}</span>
                       </div>
                     </div>

                     {/* Statement Movements Table */}
                     <div className="border border-slate-300 rounded-[4px] overflow-hidden">
                       <table className="w-full text-[11px] text-right">
                         <thead className="bg-slate-100 text-slate-700 border-b border-slate-300 font-black">
                           <tr>
                             <th className="p-2 text-center w-8">#</th>
                             <th className="p-2 w-28">التاريخ والوقت</th>
                             <th className="p-2">تفاصيل الحركة المالية والبيان</th>
                             <th className="p-2 text-left w-20">عليه (مدين)</th>
                             <th className="p-2 text-left w-20">له (دائن)</th>
                             <th className="p-2 text-left w-24">الرصيد المتبقي</th>
                           </tr>
                         </thead>
                         <tbody className="divide-y divide-slate-200">
                           {filteredHistory.map((entry: any, index: number) => {
                             const isDebit = entry.isDebit;
                             const isCredit = entry.isCredit;
                             return (
                               <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                                 <td className="p-2 text-center text-slate-400 font-bold">{filteredHistory.length - index}</td>
                                 <td className="p-2 text-slate-500 font-medium whitespace-nowrap">{entry.date}</td>
                                 <td className="p-2">
                                   <div className="font-bold text-slate-800">{entry.description}</div>
                                   {entry.note ? <span className="text-slate-500 text-[9px] font-medium block mt-0.5">• {entry.note}</span> : null}
                                 </td>
                                 <td className="p-2 font-black text-left text-rose-600 whitespace-nowrap" dir="ltr">{isCredit ? formatNum(entry.amount) : '-'}</td>
                                 <td className="p-2 font-black text-left text-emerald-600 whitespace-nowrap" dir="ltr">{isDebit ? formatNum(entry.amount) : '-'}</td>
                                 <td className="p-2 font-black text-left text-slate-900 whitespace-nowrap" dir="ltr">{formatNum(entry.runningBalance)}</td>
                                </tr>
                             );
                           })}
                         </tbody>
                       </table>
                     </div>
                   </div>

                   {/* Statement Footer: Digital stamp & Signatures */}
                   <div className="flex justify-between items-end mt-12 pt-6 border-t border-slate-200">
                     <div className="flex flex-col gap-1 items-center">
                       <span className="text-[10px] text-slate-400 font-black mb-1">الختم والاعتماد الرقمي الرسمي</span>
                       <SecurityStamp />
                     </div>
                     <div className="flex gap-16">
                       <div className="text-center">
                         <span className="text-[10px] text-slate-500 font-black block mb-12">توقيع مسؤول المراجعة والتدقيق</span>
                         <div className="w-36 border-b border-slate-400 border-dashed"></div>
                       </div>
                       <div className="text-center">
                         <span className="text-[10px] text-slate-500 font-black block mb-12">توقيع الطرف الثاني المستلم</span>
                         <div className="w-36 border-b border-slate-400 border-dashed"></div>
                       </div>
                     </div>
                   </div>
                 </div>
               </div>
             </div>
          </div>

        </div>
      </div>
    </motion.div>
  );
};

const LiveClock = () => {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-800/50/80 backdrop-blur border border-slate-200 dark:border-slate-700/60 px-3 md:px-4 py-1.5 md:py-2 rounded-[4px] shadow-sm text-center min-w-[90px]">
      <span className="text-xs md:text-sm font-bold text-slate-800 dark:text-slate-200 tabular-nums tracking-tight font-mono" dir="ltr">
        {time.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </span>
      <span className="text-[9px] md:text-[10px] font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
        {time.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
      </span>
    </div>
  );
};

export default function App() {
  const [state, setState] = useState<AppState>(getInitialState());
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [lastAddedColumn, setLastAddedColumn] = useState<string>('name');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [skipLogin, setSkipLogin] = useState(false);
  const [showAddBranchModal, setShowAddBranchModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCompany, setNewBranchCompany] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authError, setAuthError] = useState('');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [currentBranchId, setCurrentBranchId] = useState<string | null>(null);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  
  const [history, setHistory] = useState<DailySnapshot[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'sales' | 'payments' | 'pending' | 'cash' | 'archive' | 'history' | 'ledger' | 'analytics' | 'settings' | 'admin' | 'shift' | 'bank_deposits' | 'audit_alerts' | 'ledger_accounts' | 'multi_analytics' | 'audit_logs'>('dashboard');
  const [reportSubTab, setReportSubTab] = useState<'ledger' | 'trial' | 'pl' | 'cashflow' | 'visuals'>('ledger');
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const isInitialLoad = useRef(true);

  // New Shift, Mobile UX & Audit State
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showMobileDetails, setShowMobileDetails] = useState(false);

  const logAuditEvent = (action: string, category: string, details: string, oldValue?: string, newValue?: string) => {
    const newEntry: AuditLogEntry = {
      id: generateId(),
      timestamp: Date.now(),
      userEmail: user?.email || userProfile?.email || 'كاشير الوردية',
      action,
      category,
      details,
      oldValue,
      newValue
    };
    setState(prev => ({
      ...prev,
      auditLogs: [newEntry, ...(prev.auditLogs || [])]
    }));
  };

  const handleAddBankDeposit = (item: any) => {
    const newDeposit: Transaction = {
      id: generateId(),
      name: item.name,
      amount: item.amount,
      bankName: item.bankName,
      status: item.status,
      referenceNo: item.referenceNo,
      attachmentUrl: item.attachmentUrl,
      attachmentName: item.attachmentName,
      createdAt: item.createdAt
    };
    setState(prev => ({
      ...prev,
      cashDeposits: [newDeposit, ...prev.cashDeposits]
    }));
    logAuditEvent('إضافة إيداع بنكي', 'الإيداعات البنكية', `إيداع ${item.amount} ر.س في ${item.bankName}`);
    showToast('تم تسجيل عملية الإيداع بنجاح', 'success');
  };

  const handleUpdateBankDeposit = (id: string, updates: Partial<Transaction>) => {
    setState(prev => ({
      ...prev,
      cashDeposits: prev.cashDeposits.map(d => d.id === id ? { ...d, ...updates } : d)
    }));
    if (updates.status) {
      logAuditEvent('تغيير حالة الإيداع', 'الإيداعات البنكية', `تم تغيير الحالة إلى ${updates.status === 'confirmed' ? 'تم التأكيد' : 'قيد الإيداع'}`);
      showToast('تم تحديث حالة الإيداع', 'success');
    }
  };

  const handleDeleteBankDeposit = (id: string) => {
    setState(prev => ({
      ...prev,
      cashDeposits: prev.cashDeposits.filter(d => d.id !== id)
    }));
    logAuditEvent('حذف إيداع بنكي', 'الإيداعات البنكية', `تم حذف الإيداع`);
    showToast('تم حذف الإيداع بنجاح', 'success');
  };

  const handleAddLedgerAccount = (acc: any) => {
    const newAcc: LedgerAccount = {
      id: generateId(),
      name: acc.name,
      type: acc.type,
      phone: acc.phone,
      notes: acc.notes,
      entries: []
    };
    setState(prev => ({
      ...prev,
      ledgerAccounts: [...(prev.ledgerAccounts || []), newAcc]
    }));
    logAuditEvent('إضافة حساب آجل', 'الذمم والحسابات', `فتح حساب جديد: ${acc.name}`);
    showToast('تم فتح الحساب بنجاح', 'success');
  };

  const handleAddLedgerEntry = (accountId: string, entry: any) => {
    const newEntry = {
      id: generateId(),
      ...entry
    };
    setState(prev => ({
      ...prev,
      ledgerAccounts: (prev.ledgerAccounts || []).map(acc => {
        if (acc.id === accountId) {
          return {
            ...acc,
            entries: [newEntry, ...(acc.entries || [])]
          };
        }
        return acc;
      })
    }));
    logAuditEvent('إضافة حركة كشف حساب', 'الذمم والحسابات', `حركة (${entry.description}) بقيمة ${entry.debit || entry.credit} ر.س`);
    showToast('تم تسجيل الحركة بنجاح', 'success');
  };

  const handleDeleteLedgerEntry = (accountId: string, entryId: string) => {
    setState(prev => ({
      ...prev,
      ledgerAccounts: (prev.ledgerAccounts || []).map(acc => {
        if (acc.id === accountId) {
          return {
            ...acc,
            entries: (acc.entries || []).filter(e => e.id !== entryId)
          };
        }
        return acc;
      })
    }));
    logAuditEvent('حذف حركة كشف حساب', 'الذمم والحسابات', `تم حذف حركة كشف حساب`);
  };

  const handleDeleteLedgerAccount = (accountId: string) => {
    setState(prev => ({
      ...prev,
      ledgerAccounts: (prev.ledgerAccounts || []).filter(acc => acc.id !== accountId)
    }));
    logAuditEvent('حذف حساب آجل', 'الذمم والحسابات', `حذف حساب آجل بالكامل`);
    showToast('تم حذف الحساب بنجاح', 'success');
  };
  
  // Export State
  const [showExportModal, setShowExportModal] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportMode, setExportMode] = useState<'summary' | 'comprehensive' | 'detailed'>('summary');
  const [exportFormat, setExportFormat] = useState<'pdf' | 'image'>('pdf');
  
  // Ledger Filter State
  const [ledgerFilter, setLedgerFilter] = useState({
    startDate: '',
    endDate: '',
    category: 'all',
    search: ''
  });

  // Managing Fund State
  const [managingFund, setManagingFund] = useState<{item: Transaction, field: 'pendingFundsOwedToUs' | 'pendingFundsOwedByUs'} | null>(null);

  // UI State
  const [toast, setToast] = useState<{message: string, type: 'success'|'error'} | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{message: string, onConfirm: () => void} | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  
  // Modals State
  const [activeNetworkPosId, setActiveNetworkPosId] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      showToast("تم استعادة الاتصال بالإنترنت ومزامنة الحركات مع السحابة!", "success");
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast("أنت تعمل حالياً دون اتصال. سيتم حفظ وإدخال الحركات ومزامنتها تلقائياً فور عودة الاتصال", "error");
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const [currentAppView, setCurrentAppView] = useState<'launcher' | 'treasury' | 'attendance'>('launcher');

  // Keyboard shortcut listener to add new items and focus them instantly
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcut when we are active in the Cash Manager (treasury) app view
      if (currentAppView !== 'treasury') return;

      // Match F9 key
      const isF9Shortcut = e.key === 'F9' || e.code === 'F9';

      if (isF9Shortcut) {
        e.preventDefault();
        
        if (activeTab === 'dashboard' || activeTab === 'sales') {
          if (activeTab === 'dashboard') {
            setActiveTab('sales');
          }
          addPOSRow();
          showToast('تم إضافة نقطة بيع جديدة وتوجيه التركيز إليها', 'success');
        } else if (activeTab === 'payments') {
          addTransaction('expenses');
          showToast('تم إضافة بند مصروفات جديد وتوجيه التركيز إليه', 'success');
        } else if (activeTab === 'pending') {
          addTransaction('pendingFundsOwedToUs');
          showToast('تم إضافة بند أموال معلقة لنا وتوجيه التركيز إليه', 'success');
        } else if (activeTab === 'cash') {
          addTransaction('customCashAmounts');
          showToast('تم إضافة رزمة/كاش مجمع وتوجيه التركيز إليه', 'success');
        } else {
          showToast('يرجى الانتقال لصفحة المبيعات أو المدفوعات لإضافة بنود جديدة', 'error');
        }
        return;
      }

      // Handle ArrowDown and ArrowUp for inputs
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const activeId = document.activeElement ? document.activeElement.id : '';
        if (activeId && activeId.startsWith('input-')) {
          const parts = activeId.split('-');
          if (parts.length >= 4) {
            const field = parts[1];  // e.g. 'expenses', 'posData', 'pendingFundsOwedToUs', etc.
            const column = parts[2]; // e.g. 'name', 'amount', 'sales', 'returns', 'invoiceCount', 'physicalCash'
            const itemId = parts.slice(3).join('-');

            const list = state[field as keyof AppState] as any[];
            if (Array.isArray(list)) {
              const index = list.findIndex((item: any) => item.id === itemId);
              if (index !== -1) {
                // For non-POS data fields, focus the "name" (البيان) input of the row
                const targetColumn = field === 'posData' ? column : 'name';

                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  if (index < list.length - 1) {
                    const nextItem = list[index + 1];
                    const nextEl = document.getElementById(`input-${field}-${targetColumn}-${nextItem.id}`);
                    if (nextEl) {
                      (nextEl as HTMLInputElement).focus();
                      (nextEl as HTMLInputElement).select();
                    }
                  } else if (index === list.length - 1) {
                    // Last row: automatically trigger add action!
                    setLastAddedColumn(targetColumn);
                    if (field === 'posData') {
                      addPOSRow();
                    } else {
                      addTransaction(field as keyof AppState);
                    }
                  }
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (index > 0) {
                    const prevItem = list[index - 1];
                    const prevEl = document.getElementById(`input-${field}-${targetColumn}-${prevItem.id}`);
                    if (prevEl) {
                      (prevEl as HTMLInputElement).focus();
                      (prevEl as HTMLInputElement).select();
                    }
                  }
                }
              }
            }
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentAppView, activeTab, state]);

  // Autofocus target element when lastAddedId changes
  useEffect(() => {
    if (lastAddedId) {
      const timer = setTimeout(() => {
        const el = document.querySelector(`[id$="-${lastAddedColumn}-${lastAddedId}"]`) || 
                   document.querySelector(`[id$="-${lastAddedId}"]`);
        if (el) {
          (el as HTMLInputElement).focus();
          (el as HTMLInputElement).select();
        }
        setLastAddedId(null);
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [lastAddedId, lastAddedColumn]);

  const [theme, setTheme] = useState<'system'|'light'|'dark'>(() => {
    return (safeLocalStorage.getItem('smart_safe_theme') as any) || 'system';
  });

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_theme', theme);
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    let activeTheme = theme;
    if (theme === 'system') {
      activeTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    root.classList.add(activeTheme);

    // Dynamic browser theme-color for mobile header/status bar
    try {
      let metaThemeColor = document.querySelector('meta[name="theme-color"]');
      if (!metaThemeColor) {
        metaThemeColor = document.createElement('meta');
        metaThemeColor.setAttribute('name', 'theme-color');
        document.head.appendChild(metaThemeColor);
      }
      metaThemeColor.setAttribute('content', activeTheme === 'dark' ? '#0d182a' : '#ffffff');
    } catch(e) {}
  }, [theme]);

  const [uiScale, setUiScale] = useState<number>(() => {
    return Number(safeLocalStorage.getItem('smart_safe_ui_scale') || 1);
  });
  
  const [companyName, setCompanyName] = useState<string>(() => {
    return safeLocalStorage.getItem('smart_safe_company_name') || 'اسم شركتك هنا';
  });

  const [ledgerPrintCols, setLedgerPrintCols] = useState(() => {
    try {
      const stored = safeLocalStorage.getItem('smart_safe_ledger_cols');
      return stored ? JSON.parse(stored) : { date: true, desc: true, category: true, in: true, out: true, bal: true };
    } catch {
      return { date: true, desc: true, category: true, in: true, out: true, bal: true };
    }
  });
  
  const [thermalMargins, setThermalMargins] = useState<{ right: number, left: number, top: number }>(() => {
    try {
      const stored = safeLocalStorage.getItem('smart_safe_thermal_margins');
      return stored ? { top: 0, ...JSON.parse(stored) } : { right: 24, left: 24, top: 0 };
    } catch {
      return { right: 24, left: 24, top: 0 };
    }
  });

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_ui_scale', uiScale.toString());
  }, [uiScale]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_company_name', companyName);
  }, [companyName]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_ledger_cols', JSON.stringify(ledgerPrintCols));
  }, [ledgerPrintCols]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_thermal_margins', JSON.stringify(thermalMargins));
  }, [thermalMargins]);

  const [appLogoUrl, setAppLogoUrl] = useState<string>(() => {
    return safeLocalStorage.getItem('smart_safe_app_logo') || '';
  });

  const [faviconLogoUrl, setFaviconLogoUrl] = useState<string>(() => {
    return safeLocalStorage.getItem('smart_safe_favicon_logo') || '';
  });

  const [pwaLogoUrl, setPwaLogoUrl] = useState<string>(() => {
    return safeLocalStorage.getItem('smart_safe_pwa_logo') || '';
  });

  const [printLogoUrl, setPrintLogoUrl] = useState<string>(() => {
    return safeLocalStorage.getItem('smart_safe_print_logo') || '';
  });

  const [logoSize, setLogoSize] = useState<number>(() => {
    return Number(safeLocalStorage.getItem('smart_safe_logo_size') || 36);
  });

  const [logoPosition, setLogoPosition] = useState<'right'|'center'|'left'>(() => {
    return (safeLocalStorage.getItem('smart_safe_logo_position') as any) || 'right';
  });

  const [logoBg, setLogoBg] = useState<'white'|'dark'|'transparent'>(() => {
    return (safeLocalStorage.getItem('smart_safe_logo_bg') as any) || 'white';
  });

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_app_logo', appLogoUrl);
  }, [appLogoUrl]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_favicon_logo', faviconLogoUrl);
    if (faviconLogoUrl) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.getElementsByTagName('head')[0].appendChild(link);
      }
      link.href = faviconLogoUrl;
    }
  }, [faviconLogoUrl]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_pwa_logo', pwaLogoUrl);
    let appleLink: HTMLLinkElement | null = document.querySelector("link[rel='apple-touch-icon']");
    if (pwaLogoUrl && appleLink) {
      appleLink.href = pwaLogoUrl;
    }
  }, [pwaLogoUrl]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_print_logo', printLogoUrl);
  }, [printLogoUrl]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_logo_size', logoSize.toString());
  }, [logoSize]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_logo_position', logoPosition);
  }, [logoPosition]);

  useEffect(() => {
    safeLocalStorage.setItem('smart_safe_logo_bg', logoBg);
  }, [logoBg]);

  const currentLogo = appLogoUrl || appLogo;

  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const handleSaveCompanySettingsToDb = async () => {
    if (!currentBranchId) {
      showToast("برجاء اختيار فرع أولاً لحفظ البيانات في السحابة", "error");
      return;
    }
    setIsSavingSettings(true);
    try {
      await updateDoc(doc(db, 'branches', currentBranchId), {
        companyName: companyName.trim(),
        appLogoUrl: appLogoUrl,
        faviconLogoUrl: faviconLogoUrl,
        pwaLogoUrl: pwaLogoUrl,
        printLogoUrl: printLogoUrl,
        logoSize: logoSize,
        logoPosition: logoPosition,
        logoBg: logoBg
      });
      // also update local branches list state
      setBranches(prev => prev.map(b => b.id === currentBranchId ? { ...b, companyName: companyName.trim(), appLogoUrl: appLogoUrl } : b));
      showToast("تم حفظ الاسم وجميع الشعارات وإعدادات المظهر بنجاح في قاعدة البيانات", "success");
    } catch (e) {
      console.error(e);
      showToast("فشل في حفظ البيانات بقاعدة البيانات", "error");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const showToast = (message: string, type: 'success'|'error' = 'success') => {
    setToast({message, type});
    setTimeout(() => setToast(null), 3000);
  };
  const [viewSnapshot, setViewSnapshot] = useState<DailySnapshot | null>(null);

  const loadBranchData = async (branchId: string) => {
    try {
      // Load custom branch company name and logo if available
      const branchDocRef = doc(db, 'branches', branchId);
      const branchDocSnap = await getDoc(branchDocRef);
      if (branchDocSnap.exists()) {
        const branchData = branchDocSnap.data();
        if (branchData.companyName) setCompanyName(branchData.companyName);
        if (branchData.appLogoUrl !== undefined) setAppLogoUrl(branchData.appLogoUrl);
        if (branchData.faviconLogoUrl !== undefined) setFaviconLogoUrl(branchData.faviconLogoUrl);
        if (branchData.pwaLogoUrl !== undefined) setPwaLogoUrl(branchData.pwaLogoUrl);
        if (branchData.printLogoUrl !== undefined) setPrintLogoUrl(branchData.printLogoUrl);
        if (branchData.logoSize !== undefined) setLogoSize(branchData.logoSize);
        if (branchData.logoPosition !== undefined) setLogoPosition(branchData.logoPosition);
        if (branchData.logoBg !== undefined) setLogoBg(branchData.logoBg);
      }

      const docRef = doc(db, `branches/${branchId}/treasury/state`);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const loadedData = docSnap.data() as AppState;
        const defaultState = getInitialState();
        const data = {
          ...defaultState,
          ...loadedData,
          savedNames: {
            ...defaultState.savedNames,
            ...(loadedData.savedNames || {})
          }
        };
        if (data.posData) {
          data.posData = data.posData.map(p => ({
            ...p,
            networks: Array.isArray(p.networks) ? p.networks : [(p as any).network || 0]
          }));
        }
        setState(data);
      } else {
        setState(getInitialState());
      }
      
      const historyRef = collection(db, `branches/${branchId}/treasury_history`);
      const q = query(historyRef, orderBy('timestamp', 'desc'));
      const historySnap = await getDocs(q);
      
      const historyData = historySnap.docs.map((d: any) => ({ id: d.id, ...d.data() } as DailySnapshot));
      setHistory(historyData);
    } catch (e) {
      console.error(e);
      showToast("خطأ في تحميل بيانات الفرع", "error");
    }
  };

  const handleAddBranchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) return;
    try {
      const newBranch = {
        name: newBranchName.trim(),
        companyName: newBranchCompany.trim() || 'اسم شركتك هنا',
        createdAt: Date.now()
      };
      const docRef = await addDoc(collection(db, 'branches'), newBranch);
      setBranches(prev => [...prev, { id: docRef.id, ...newBranch }]);
      showToast("تمت إضافة الفرع بنجاح للشركة المحددة", "success");
      setShowAddBranchModal(false);
      setNewBranchName('');
      setNewBranchCompany('');
    } catch (e) {
      showToast("خطأ في إضافة الفرع", "error");
    }
  };

  const handleUpdateUser = async (userId: string, updates: Partial<UserProfile>) => {
    try {
      await updateDoc(doc(db, `users/${userId}`), updates);
      setAdminUsers(prev => prev.map(u => u.uid === userId ? { ...u, ...updates } as UserProfile : u));
      showToast("تم تحديث بيانات المستخدم", "success");
    } catch (e) {
      showToast("خطأ في تحديث البيانات", "error");
    }
  };

  const handleUpdateBranch = async (branchId: string, newName: string, newCompanyName: string = '') => {
    if (!newName.trim() || !user || userProfile?.role !== 'admin') return;
    try {
      await updateDoc(doc(db, 'branches', branchId), { 
        name: newName.trim(),
        companyName: newCompanyName.trim()
      });
      setBranches(prev => prev.map(b => b.id === branchId ? { ...b, name: newName.trim(), companyName: newCompanyName.trim() } : b));
      if (currentBranchId === branchId) {
        setCompanyName(newCompanyName.trim() || 'اسم شركتك هنا');
      }
      showToast("تم تحديث بيانات الشركة والفرع بنجاح", "success");
    } catch (e) {
      showToast("خطأ في تحديث البيانات", "error");
    }
  };

  const handleDeleteBranch = async (branchId: string) => {
    if (!user || userProfile?.role !== 'admin') return;
    if (!window.confirm('هل أنت متأكد من حذف هذا الفرع نهائياً؟')) return;
    try {
      await updateDoc(doc(db, 'branches', branchId), { deleted: true }); // Soft delete
      setBranches(prev => prev.filter(b => b.id !== branchId));
      if (currentBranchId === branchId) {
        setCurrentBranchId(null);
        setState(getInitialState());
        setHistory([]);
      }
      showToast("تم إخفاء/حذف الفرع بنجاح", "success");
    } catch (e) {
      showToast("خطأ في حذف الفرع", "error");
    }
  };

  useEffect(() => {
    let isMounted = true;
    
    // Fallback timer: force exit loading state if Firebase hangs
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setLoading(false);
        // If it hangs, we can try to fall back to local data gracefully
        const saved = safeLocalStorage.getItem('treasury_app_data');
        if (saved && isMounted) {
            try {
              const parsed = JSON.parse(saved);
              const defaultState = getInitialState();
              setState({
                ...defaultState,
                ...parsed,
                savedNames: {
                  ...defaultState.savedNames,
                  ...(parsed.savedNames || {})
                }
              });
            } catch(e) {}
        }
      }
    }, 7000);

    if (!auth) {
      if (isMounted) setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const withTimeout = (promise: Promise<any>, ms: number) => 
            Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

          // Fetch user profile
          const profileRef = doc(db, `users/${currentUser.uid}`);
          const profileSnap = await withTimeout(getDoc(profileRef), 5000);
          let currentProfile: UserProfile;

          if (!profileSnap.exists()) {
            const isAdmin = currentUser.email === 'kk.rizk@gmail.com';
            currentProfile = {
              uid: currentUser.uid,
              email: currentUser.email || '',
              role: isAdmin ? 'admin' : 'cashier',
              status: isAdmin ? 'active' : 'pending',
              branchId: null,
              createdAt: Date.now()
            };
            await setDoc(profileRef, currentProfile);
          } else {
            currentProfile = profileSnap.data() as UserProfile;
          }
          if (isMounted) setUserProfile(currentProfile);

          if (currentProfile.status === 'active') {
            if (currentProfile.role === 'admin') {
              // Load all branches and users for admin
              const branchesRef = collection(db, 'branches');
              const branchesSnap = await withTimeout(getDocs(branchesRef), 5000);
              const loadedBranches = branchesSnap.docs.map(d => ({id: d.id, ...d.data()} as Branch));
              if (isMounted) setBranches(loadedBranches);

              const usersRef = collection(db, 'users');
              const usersSnap = await withTimeout(getDocs(usersRef), 5000);
              const loadedUsers = usersSnap.docs.map(d => d.data() as UserProfile);
              if (isMounted) setAdminUsers(loadedUsers);

              // If admin has a branch selected, fetch its data, else fetch their own isolated or just leave empty
              if (currentBranchId) {
                 await loadBranchData(currentBranchId);
              }
            } else if (currentProfile.branchId) {
              // Cashier or Manager: loads their assigned branch
              if (isMounted) setCurrentBranchId(currentProfile.branchId);
              await loadBranchData(currentProfile.branchId);
            }
          }
        } catch (error) {
          console.error("Error loading data from Firebase:", error);
          if (error instanceof Error && error.message === 'timeout') {
            showToast("تأخر الاتصال بالسحابة، قد تكون غير متصل بالإنترنت", "error");
          }
        }
      } else {
        if (isMounted) {
            setUserProfile(null);
            setCurrentBranchId(null);
            setBranches([]);
        }
      }
      if (isMounted) {
        clearTimeout(safetyTimer);
        setLoading(false);
      }
    });
    
    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
      unsubscribe();
    };
  }, []);

  const handleGoogleLogin = async () => {
    setAuthError('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      showToast("تم تسجيل الدخول بحساب جوجل بنجاح", "success");
      setShowAuthModal(false);
    } catch (error: any) {
      console.error("Google login failed", error);
      setAuthError(error.message || "فشل تسجيل الدخول بواسطة جوجل");
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (isSignUp) {
        await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        showToast("تم إنشاء الحساب بنجاح", "success");
      } else {
        await signInWithEmailAndPassword(auth, authEmail, authPassword);
        showToast("تم تسجيل الدخول بنجاح", "success");
      }
      setShowAuthModal(false);
      setAuthPassword('');
    } catch (error: any) {
      console.error("Auth error", error);
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        setAuthError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
      } else if (error.code === 'auth/email-already-in-use') {
        setAuthError('البريد الإلكتروني مستخدم مسبقاً');
      } else if (error.code === 'auth/weak-password') {
        setAuthError('كلمة المرور ضعيفة جداً (يجب أن تكون 6 أحرف على الأقل)');
      } else {
        setAuthError(error.message);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setState(getInitialState());
      setHistory([]);
      showToast("تم تسجيل الخروج بنجاح", "success");
    } catch (error) {
      console.error("Logout failed", error);
      showToast("فشل تسجيل الخروج", "error");
    }
  };

  const [shiftInfo, setShiftInfo] = useState({
    shiftName: 'الوردية الأولى',
    cashierName: '',
    receiverName: '',
    varianceNotes: ''
  });

  const [printView, setPrintView] = useState<'none' | 'comprehensive_a4' | 'daily' | 'daily_thermal' | 'pending' | 'pos' | 'pos_thermal' | 'history' | 'history_thermal' | 'cash_audit' | 'cash_audit_thermal'>('none');
  const [activePrintPosId, setActivePrintPosId] = useState<string | null>(null);
  const [printSnapshot, setPrintSnapshot] = useState<{state: AppState, summary: ReturnType<typeof getSummary>} | null>(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [thermalPreviewData, setThermalPreviewData] = useState<{ type: 'daily' | 'pos' | 'history' | 'cash_audit', id?: string, snap?: any } | null>(null);

  const handlePrintCashAudit = (format: 'a4' | 'thermal' = 'a4') => {
    if (format === 'thermal') {
      setThermalPreviewData({ type: 'cash_audit' });
      return;
    }
    setPrintView('cash_audit');
    setIsExporting(true);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const [pdfCaptureView, setPdfCaptureView] = useState<'none' | 'daily' | 'comprehensive_a4' | 'pending'>('none');
  const [isGeneratingAppPdf, setIsGeneratingAppPdf] = useState(false);

  const handleExportDirectPDF = async (viewType: 'daily' | 'comprehensive_a4' | 'pending') => {
    setIsGeneratingAppPdf(true);
    setPdfCaptureView(viewType);
    showToast('جاري تحضير ورسم تقارير الـ PDF المستقلة...', 'success');
    
    setTimeout(async () => {
      try {
        const element = document.getElementById('hidden-pdf-capture-target');
        if (!element) {
          throw new Error("Target element for PDF capturing not found in DOM");
        }
        
        const dataUrl = await toPng(element, {
          quality: 1.0,
          backgroundColor: '#ffffff',
          pixelRatio: 3,
          style: {
            transform: 'none',
          }
        });
        
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        
        const img = new Image();
        img.src = dataUrl;
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
        });
        
        const imgWidth = pdfWidth;
        const imgHeight = (img.naturalHeight * pdfWidth) / img.naturalWidth;
        
        let heightLeft = imgHeight;
        let position = 0;
        
        pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
        heightLeft -= pdfHeight;
        
        while (heightLeft > 0) {
          position = heightLeft - imgHeight;
          pdf.addPage();
          pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
          heightLeft -= pdfHeight;
        }
        
        const typeStr = viewType === 'daily' ? 'التقرير_المبسط' : viewType === 'comprehensive_a4' ? 'التقرير_الشامل' : 'تقرير_الذمم_المعلقة';
        pdf.save(`${typeStr}_${state.date.split('/').join('-')}.pdf`);
        showToast('تم تحميل ملف الـ PDF عالي الجودة بنجاح', 'success');
      } catch (err) {
        console.error("Direct PDF capture failed:", err);
        showToast('فشل رسم ملف الـ PDF. يرجى استخدام طباعة المتصفح كبديل', 'error');
      } finally {
        setPdfCaptureView('none');
        setIsGeneratingAppPdf(false);
      }
    }, 400);
  };

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintView('none');
      setIsExporting(false);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);


const handleCopyDailyReport = () => {
    // Calculate monthly data based on history and current state
    const allData = [...history.map((s: any) => ({ ...s.state, isCurrent: false })), { ...state, isCurrent: true }];
    const uniqueMetricsMap = new Map();
    
    allData.forEach((item: any) => {
        let netSales = 0;
        if (item.posData) {
            netSales = item.posData.reduce((acc: number, pos: any) => acc + (pos.sales - pos.returns), 0);
        }
        
        let d = item.date;
        const parts = d.split('/');
        let month = String(new Date().getMonth() + 1).padStart(2, '0');
        let year = String(new Date().getFullYear());
        
        if (parts.length === 3) {
            month = parts[1];
            year = parts[2];
        }
        
        if (!uniqueMetricsMap.has(d)) {
            uniqueMetricsMap.set(d, { netSales, month, year, isCurrent: item.isCurrent });
        } else {
            if (item.isCurrent) {
                uniqueMetricsMap.set(d, { netSales, month, year, isCurrent: item.isCurrent });
            }
        }
    });

    const currentMonthStr = String(new Date().getMonth() + 1).padStart(2, '0');
    const currentYearStr = String(new Date().getFullYear());
    
    const dailyMetrics = Array.from(uniqueMetricsMap.values());
    const monthlyMetrics = dailyMetrics.filter(d => d.month === currentMonthStr && d.year === currentYearStr);
    
    const totalMonthlySales = monthlyMetrics.reduce((sum, d) => sum + d.netSales, 0);
    const daysRecorded = monthlyMetrics.length || 1;
    const monthlyAverage = totalMonthlySales / daysRecorded;

    const timeFormatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    
    const text = `═══════════════════════════════════════
           📊 تقرير مبيعات اليوم
═══════════════════════════════════════

📅 التاريخ: ${state.date}

💰 إجمالي مبيعات اليوم
   ${formatNum(currentSummary.netSales)} ريال

📈 المتوسط الشهري (حتى اليوم)
   ${formatNum(monthlyAverage)} ريال

📊 إجمالي مبيعات الشهر (تراكمي)
   ${formatNum(totalMonthlySales)} ريال

═══════════════════════════════════════
   تم إنشاء التقرير في: ${timeFormatter.format(new Date())}
═══════════════════════════════════════`;

    navigator.clipboard.writeText(text);
    showToast('تم نسخ التقرير للحافظة', 'success');
};

  const handleExport = (format: 'a4' | 'thermal' = 'a4') => {
    setShowExportModal(false);
    
    if (format === 'thermal') {
      setThermalPreviewData({ type: 'daily' });
      return;
    }

    setIsExporting(true);
    if (exportMode === 'summary') {
      setPrintView('daily');
    } else if (exportMode === 'comprehensive') {
      setPrintView('comprehensive_a4');
    } else {
      setPrintView('none');
    }
    
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handlePrintPos = (posId: string, format: 'a4' | 'thermal' = 'a4') => {
    setActivePrintPosId(posId);
    if (format === 'thermal') {
      setThermalPreviewData({ type: 'pos', id: posId });
      return;
    }
    setPrintView('pos');
    setIsExporting(true);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handlePrintPending = () => {
    setPrintView('pending');
    setIsExporting(true); // Re-use isExporting overlay for UI blocking
    
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const handlePrintHistory = (snap: DailySnapshot, format: 'a4' | 'thermal' = 'a4') => {
    setPrintSnapshot({ state: snap.state, summary: snap.summary });
    if (format === 'thermal') {
      setThermalPreviewData({ type: 'history', snap });
      return;
    }
    setPrintView('history');
    setIsExporting(true);
    setTimeout(() => {
      window.print();
    }, 500);
  };

  const saveStateToFirebase = async (newState: AppState, isAutoSave = false) => {
    if (!user || userProfile?.status !== 'active' || !currentBranchId) {
      safeLocalStorage.setItem('treasury_app_data', JSON.stringify(newState));
      if (!isAutoSave) {
         if (!user) showToast('تم الحفظ محلياً (يرجى تسجيل الدخول للحفظ السحابي)', 'success');
         else showToast('تم الحفظ محلياً (ليس لديك فرع محدد أو الصلاحيات لم تكتمل)', 'success');
      }
      return;
    }
    setSaving(true);
    try {
      const sanitizedState = JSON.parse(JSON.stringify(newState));
      await setDoc(doc(db, `branches/${currentBranchId}/treasury/state`), sanitizedState);
      if (!isAutoSave) showToast('تم حفظ البيانات بنجاح في السحابة للفرع!', 'success');
    } catch (error) {
      console.error("Error saving to Firebase:", error);
      if (!isAutoSave) showToast('حدث خطأ أثناء الحفظ', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Auto-save effect
  useEffect(() => {
    if (loading) {
      isInitialLoad.current = true;
      return;
    }
    if (isInitialLoad.current) {
      isInitialLoad.current = false;
      return;
    }
    
    const timer = setTimeout(() => {
      saveStateToFirebase(state, true);
    }, 2000);

    return () => clearTimeout(timer);
  }, [state, loading]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Ctrl + S: Save
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveStateToFirebase(state);
        showToast('تم الحفظ يدوياً بنجاح', 'success');
      }
      // Ctrl + P: Print / Export
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowExportModal(true);
      }
      // Esc to close modals
      if (e.key === 'Escape') {
        if (confirmDialog) setConfirmDialog(null);
        else if (managingFund) setManagingFund(null);
        else if (viewSnapshot) setViewSnapshot(null);
        else {
          setShowAuthModal(false);
          setShowAddBranchModal(false);
          setShowExportModal(false);
          setShowSettingsModal(false);
        }
      }

      // Enter key for navigation
      if (e.key === 'Enter') {
        const target = e.target as HTMLElement;
        // Don't intercept if it's a textarea or a button
        if (target.tagName !== 'TEXTAREA' && target.tagName !== 'BUTTON') {
          e.preventDefault();
          const focusableElements = Array.from(document.querySelectorAll('input, button, select, textarea')) as HTMLElement[];
          const currentIndex = focusableElements.indexOf(target);
          if (currentIndex > -1 && currentIndex < focusableElements.length - 1) {
            focusableElements[currentIndex + 1].focus();
          }
        }
      }
    };
    
    const handleMouseWheel = (e: WheelEvent) => {
      if (document.activeElement?.tagName === 'INPUT' && (document.activeElement as HTMLInputElement).type === 'number') {
        e.preventDefault();
      }
    };
    
    const handleFocusIn = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.type === 'number') {
        e.target.select();
      }
    };
    
    window.addEventListener('keydown', handleGlobalKeyDown);
    window.addEventListener('wheel', handleMouseWheel, { passive: false });
    window.addEventListener('focusin', handleFocusIn);
    
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      window.removeEventListener('wheel', handleMouseWheel);
      window.removeEventListener('focusin', handleFocusIn);
    };
  }, [state]);

  const handleSave = () => {
    saveStateToFirebase(state);
  };

  const handlePrint = () => {
    window.print();
  };

  const currentSummary = getSummary(state);

  const handleNewDay = () => {
    setConfirmDialog({
      message: 'بدء يوم جديد؟ سيتم حفظ اليوم الحالي في السجل، وترحيل الرصيد الفعلي والأموال المعلقة لليوم التالي وتصفير باقي الخانات.',
      onConfirm: async () => {
        const snapshot: Omit<DailySnapshot, 'id'> = {
          timestamp: Date.now(),
          state: { ...state },
          summary: currentSummary
        };

        const newState = getInitialState();
        const keepPinned = (arr: Transaction[]) => arr.filter(t => t.isPinned).map(t => ({ ...t, amount: 0 }));

        const nextState = {
          ...newState,
          date: new Date().toLocaleDateString('en-GB'),
          previousBalance: currentSummary.actualCash,
          savedNames: state.savedNames,
          archivedPendingFunds: state.archivedPendingFunds,
          
          expenseRefunds: keepPinned(state.expenseRefunds || []),
          companyPayments: keepPinned(state.companyPayments || []),
          expenses: keepPinned(state.expenses || []),
          customerTransfers: keepPinned(state.customerTransfers || []),
          cashDeposits: keepPinned(state.cashDeposits || []),
          customCashAmounts: keepPinned(state.customCashAmounts || []),
          
          pendingFundsOwedToUs: state.pendingFundsOwedToUs,
          pendingFundsOwedByUs: state.pendingFundsOwedByUs,

          historicalSales: [...(state.historicalSales || []), {
            id: generateId(),
            type: 'day',
            dateStr: state.date,
            netSales: currentSummary.netSales
          }],
          historicalMonths: state.historicalMonths || [],

          posData: state.posData.filter(p => p.isPinned || p.sales > 0 || p.returns > 0 || p.networks.length > 0 || p.physicalCash !== undefined).map(p => ({ 
            ...p, 
            sales: 0, 
            returns: 0, 
            networks: [],
            physicalCash: undefined
          })).filter(p => p.isPinned), // Keep only pinned items for the new day
        };
        
        setState(nextState);
        
        if (user && userProfile?.status === 'active' && currentBranchId) {
          try {
            const sanitizedSnapshot = JSON.parse(JSON.stringify(snapshot));
            const docRef = await addDoc(collection(db, `branches/${currentBranchId}/treasury_history`), sanitizedSnapshot);
            setHistory(prev => [{ id: docRef.id, ...snapshot }, ...prev]);
            
            const sanitizedNextState = JSON.parse(JSON.stringify(nextState));
            await setDoc(doc(db, `branches/${currentBranchId}/treasury/state`), sanitizedNextState);
            showToast('تم التقفيل بنجاح وبدء يوم جديد!', 'success');
          } catch (e) {
            console.error("Error saving history to Firebase", e);
            showToast('حدث خطأ أثناء التقفيل.', 'error');
          }
        } else {
          const newSnap = { id: generateId(), ...snapshot };
          const newHistory = [newSnap, ...history];
          setHistory(newHistory);
          safeLocalStorage.setItem('treasury_history', JSON.stringify(newHistory));
          safeLocalStorage.setItem('treasury_app_data', JSON.stringify(nextState));
          showToast('تم التقفيل محلياً بنجاح!', 'success');
        }
      }
    });
  };

  const updateField = (field: keyof AppState, value: any) => setState(prev => ({ ...prev, [field]: value }));

  const addTransaction = (field: keyof AppState) => {
    const newId = generateId();
    setLastAddedId(newId);
    setState(prev => ({ ...prev, [field]: [...(prev[field] as Transaction[] || []), { id: newId, name: '', amount: 0 }] }));
  };

  const addPOSRow = () => {
    const newId = generateId();
    setLastAddedId(newId);
    setState(prev => ({
      ...prev,
      posData: [...(prev.posData || []), { id: newId, name: '', sales: 0, returns: 0, networks: [] }]
    }));
  };

  const updateTransaction = (field: keyof AppState, id: string, key: 'name' | 'amount', value: string | number) => {
    setState(prev => {
      const list = (prev[field] as Transaction[]) || [];
      return {
        ...prev,
        [field]: list.map(t => {
          if (t.id === id) {
            if (key === 'amount' && (field === 'pendingFundsOwedToUs' || field === 'pendingFundsOwedByUs')) {
              const oldVal = Number(t.amount || 0);
              const newVal = Number(value || 0);
              if (oldVal !== newVal) {
                const diff = newVal - oldVal;
                const newHistory = [...(t.history || [])];
                const latestEntry = newHistory[newHistory.length - 1];

                if (latestEntry && latestEntry.note === 'تعديل مباشر من جدول الواجهة الخارجية') {
                  const transitionEffect = latestEntry.type === 'add' ? latestEntry.amount : -latestEntry.amount;
                  const originalBase = oldVal - transitionEffect;
                  const finalDiff = newVal - originalBase;
                  
                  if (finalDiff === 0) {
                    newHistory.pop();
                  } else {
                    latestEntry.amount = Math.abs(finalDiff);
                    latestEntry.type = finalDiff > 0 ? 'add' : 'sub';
                    latestEntry.date = new Date().toLocaleString('ar-EG');
                  }
                } else {
                  newHistory.push({
                    id: generateId(),
                    date: new Date().toLocaleString('ar-EG'),
                    amount: Math.abs(diff),
                    type: diff > 0 ? 'add' : 'sub',
                    note: 'تعديل مباشر من جدول الواجهة الخارجية'
                  });
                }

                return {
                  ...t,
                  amount: newVal,
                  history: newHistory
                };
              }
            }
            return { ...t, [key]: value };
          }
          return t;
        })
      };
    });
  };

  const handleReorderTransaction = (field: keyof AppState, id: string, direction: 'up' | 'down') => {
    setState(prev => {
      const list = [...(prev[field] as Transaction[])];
      const index = list.findIndex(item => item.id === id);
      if (index < 0) return prev;
      
      if (direction === 'up' && index > 0) {
        const temp = list[index - 1];
        list[index - 1] = list[index];
        list[index] = temp;
      } else if (direction === 'down' && index < list.length - 1) {
        const temp = list[index + 1];
        list[index + 1] = list[index];
        list[index] = temp;
      } else {
        return prev;
      }
      return { ...prev, [field]: list };
    });
  };

  const adjustFundAmount = (field: keyof AppState, id: string, amountChange: number, actionType: 'add' | 'sub', note?: string, customDate?: string) => {
    setState(prev => {
      const list = prev[field] as Transaction[];
      return {
        ...prev,
        [field]: list.map(t => {
          if (t.id === id) {
            const newHistory = [...(t.history || [])];
            newHistory.push({
              id: generateId(),
              date: customDate || new Date().toLocaleString('ar-EG'),
              amount: amountChange,
              type: actionType,
              note: note || ''
            });
            return { 
              ...t, 
              amount: actionType === 'add' ? Number(t.amount) + amountChange : Number(t.amount) - amountChange, 
              history: newHistory 
            };
          }
          return t;
        })
      };
    });
  };

  const resetFundAmount = (field: keyof AppState, id: string) => {
    setState(prev => {
      const list = prev[field] as Transaction[];
      return {
        ...prev,
        [field]: list.map(t => {
          if (t.id === id) {
            return {
              ...t,
              amount: 0,
              history: [],
              isReset: true
            };
          }
          return t;
        })
      };
    });
  };

  const editFundHistoryEntry = (field: keyof AppState, fundId: string, entryId: string, newAmount: number, newType: 'add' | 'sub', note?: string, customDate?: string) => {
    setState(prev => {
      const list = prev[field] as Transaction[];
      return {
        ...prev,
        [field]: list.map(t => {
          if (t.id === fundId && t.history) {
            const entryIndex = t.history.findIndex(h => h.id === entryId);
            if (entryIndex > -1) {
              const oldEntry = t.history[entryIndex];
              const newHistory = [...t.history];
              newHistory[entryIndex] = { 
                ...oldEntry, 
                amount: newAmount, 
                type: newType, 
                note: note !== undefined ? note : oldEntry.note,
                date: customDate || oldEntry.date
              };
              
              let currentAmount = Number(t.amount);
              if (oldEntry.type === 'add') currentAmount -= oldEntry.amount;
              else if (oldEntry.type === 'sub') currentAmount += oldEntry.amount;
              
              if (newType === 'add') currentAmount += newAmount;
              else if (newType === 'sub') currentAmount -= newAmount;

              return { ...t, amount: currentAmount, history: newHistory };
            }
          }
          return t;
        })
      };
    });
  };

  const deleteFundHistoryEntry = (field: keyof AppState, fundId: string, entryId: string) => {
    setState(prev => {
      const list = prev[field] as Transaction[];
      return {
        ...prev,
        [field]: list.map(t => {
          if (t.id === fundId && t.history) {
            const entryIndex = t.history.findIndex(h => h.id === entryId);
            if (entryIndex > -1) {
              const oldEntry = t.history[entryIndex];
              const newHistory = t.history.filter(h => h.id !== entryId);
              
              let currentAmount = Number(t.amount);
              if (oldEntry.type === 'add') currentAmount -= oldEntry.amount;
              else if (oldEntry.type === 'sub') currentAmount += oldEntry.amount;

              return { ...t, amount: currentAmount, history: newHistory };
            }
          }
          return t;
        })
      };
    });
  };

  const removeTransaction = (field: keyof AppState, id: string) => {
    setState(prev => ({ ...prev, [field]: (prev[field] as Transaction[] || []).filter(t => t.id !== id) }));
  };

  const togglePin = (field: keyof AppState, id: string) => {
    setState(prev => ({ ...prev, [field]: (prev[field] as Transaction[] || []).map(t => t.id === id ? { ...t, isPinned: !t.isPinned } : t) }));
  };

  const toggleSummary = (field: keyof AppState, id: string) => {
    setState(prev => ({ ...prev, [field]: (prev[field] as Transaction[] || []).map(t => t.id === id ? { ...t, showInSummary: !t.showInSummary } : t) }));
  };

  const archivePendingFund = (field: 'pendingFundsOwedToUs' | 'pendingFundsOwedByUs', id: string) => {
    setConfirmDialog({
      message: 'هل أنت متأكد من تسوية هذا المبلغ ونقله للأرشيف؟',
      onConfirm: () => {
        setState(prev => {
          const item = prev[field].find(t => t.id === id);
          if (!item) return prev;
          const archivedItem: ArchivedFund = {
            ...item,
            type: field === 'pendingFundsOwedToUs' ? 'toUs' : 'byUs',
            dateSettled: prev.date
          };
          return {
            ...prev,
            [field]: prev[field].filter(t => t.id !== id),
            archivedPendingFunds: [...(prev.archivedPendingFunds || []), archivedItem]
          };
        });
        showToast('تم نقل المبلغ للأرشيف بنجاح', 'success');
      }
    });
  };

  const addSavedName = (field: keyof AppState['savedNames'], name: string) => {
    if (!name || !name.trim()) return;
    const trimmed = name.trim();
    setState(prev => {
      const list = prev.savedNames[field] || [];
      if (list.includes(trimmed)) return prev;
      return { ...prev, savedNames: { ...prev.savedNames, [field]: [...list, trimmed] } };
    });
  };

  const removeSavedName = (field: keyof AppState['savedNames'], name: string) => {
    setState(prev => ({ ...prev, savedNames: { ...prev.savedNames, [field]: (prev.savedNames[field] || []).filter(n => n !== name) } }));
  };

  const generateLedgerEntries = () => {
    const entries: { id: string; date: string; description: string; type: 'in' | 'out' | 'neutral'; amount: number; category: string }[] = [];
    
    const prevPendingToUs: Record<string, number> = {};
    const prevPendingByUs: Record<string, number> = {};
    const processedHistoryIds = new Set<string>();

    // Process chronological snapshots
    const chronologicalHistory = [...history].reverse();

    // 1. Determine and insert the oldest initial/opening balance (رصيد أول المدة) as the first entry
    let openingBalance = 0;
    let openingDate = '';
    if (chronologicalHistory.length > 0) {
      openingBalance = chronologicalHistory[0].state.previousBalance || 0;
      openingDate = chronologicalHistory[0].state.date;
    } else {
      openingBalance = state.previousBalance || 0;
      openingDate = state.date;
    }

    if (openingBalance >= 0) {
      entries.push({
        id: 'opening-balance-initial',
        date: openingDate,
        description: 'رصيد أول المدة (الرصيد الافتتاحي للخزينة)',
        type: 'in', // Debit entry representing initial company cash asset
        amount: openingBalance,
        category: 'رصيد أول المدة'
      });
    }

    const processState = (s: AppState, dateStr: string) => {
      s.posData.forEach(pos => {
        if (pos.sales > 0) entries.push({ id: generateId(), date: dateStr, description: `مبيعات - ${pos.name}`, type: 'in', amount: pos.sales, category: 'مبيعات' });
        if (pos.returns > 0) entries.push({ id: generateId(), date: dateStr, description: `مرتجعات - ${pos.name}`, type: 'out', amount: pos.returns, category: 'مرتجعات' });
        const networksTotal = sumNetworks(pos.networks);
        if (networksTotal > 0) entries.push({ id: generateId(), date: dateStr, description: `شبكات - ${pos.name}`, type: 'out', amount: networksTotal, category: 'شبكات' });
      });

      s.expenseRefunds.forEach(t => t.amount > 0 && entries.push({ id: generateId(), date: dateStr, description: t.name || 'مردود مصروف', type: 'in', amount: t.amount, category: 'مردود مصروفات' }));
      s.companyPayments.forEach(t => t.amount > 0 && entries.push({ id: generateId(), date: dateStr, description: t.name || 'سداد شركة', type: 'out', amount: t.amount, category: 'سداد شركات' }));
      s.expenses.forEach(t => t.amount > 0 && entries.push({ id: generateId(), date: dateStr, description: t.name || 'مصروف', type: 'out', amount: t.amount, category: 'مصروفات' }));
      s.customerTransfers.forEach(t => t.amount > 0 && entries.push({ id: generateId(), date: dateStr, description: t.name || 'تحويل عميل', type: 'out', amount: t.amount, category: 'تحويلات عملاء' }));
      s.cashDeposits.forEach(t => t.amount > 0 && entries.push({ id: generateId(), date: dateStr, description: t.name || 'إيداع', type: 'out', amount: t.amount, category: 'إيداعات بنكية' }));
      
      s.pendingFundsOwedToUs.forEach(t => {
        const prevAmount = prevPendingToUs[t.id] || 0;
        const delta = t.amount - prevAmount;
        
        let historyNetEffect = 0;
        if (t.history) {
          t.history.forEach(h => {
            if (!processedHistoryIds.has(h.id)) {
              processedHistoryIds.add(h.id);
              historyNetEffect += (h.type === 'add' ? h.amount : -h.amount);
              
              // Owed to Us (Receivables): add increases receivable Asset (Debit), sub decreases Asset (Credit)
              entries.push({
                id: h.id,
                date: h.date,
                description: `${t.name || 'معلق لنا'} - ${h.type === 'add' ? 'إضافة' : h.type === 'sub' ? 'خصم' : 'رصيد افتتاحي'}`,
                type: h.type === 'add' ? 'in' : h.type === 'sub' ? 'out' : 'in',
                amount: h.amount,
                category: 'أموال معلقة لنا'
              });
            }
          });
        }

        const remainingDelta = delta - historyNetEffect;
        if (remainingDelta !== 0) {
          const descSuffix = prevAmount === 0 ? '' : (remainingDelta > 0 ? ' (إضافة)' : ' (خصم)');
          entries.push({ 
            id: generateId(), 
            date: dateStr, 
            description: `${t.name || 'معلق لنا'}${descSuffix}`, 
            type: remainingDelta > 0 ? 'in' : 'out', 
            amount: Math.abs(remainingDelta), 
            category: 'أموال معلقة لنا' 
          });
        }
        prevPendingToUs[t.id] = t.amount;
      });
      
      s.pendingFundsOwedByUs.forEach(t => {
        const prevAmount = prevPendingByUs[t.id] || 0;
        const delta = t.amount - prevAmount;
        
        let historyNetEffect = 0;
        if (t.history) {
          t.history.forEach(h => {
            if (!processedHistoryIds.has(h.id)) {
              processedHistoryIds.add(h.id);
              historyNetEffect += (h.type === 'add' ? h.amount : -h.amount);
              
              // Owed by Us (Supplier Payables): add increases Payable liability (Credit), sub decreases Payable liability (Debit)
              entries.push({
                id: h.id,
                date: h.date,
                description: `${t.name || 'معلق علينا'} - ${h.type === 'add' ? 'إضافة' : h.type === 'sub' ? 'خصم' : 'رصيد افتتاحي'}`,
                type: h.type === 'add' ? 'out' : h.type === 'sub' ? 'in' : 'out',
                amount: h.amount,
                category: 'أموال معلقة علينا'
              });
            }
          });
        }

        const remainingDelta = delta - historyNetEffect;
        if (remainingDelta !== 0) {
          const descSuffix = prevAmount === 0 ? '' : (remainingDelta > 0 ? ' (إضافة)' : ' (خصم)');
          entries.push({ 
            id: generateId(), 
            date: dateStr, 
            description: `${t.name || 'معلق علينا'}${descSuffix}`, 
            type: remainingDelta > 0 ? 'out' : 'in', 
            amount: Math.abs(remainingDelta), 
            category: 'أموال معلقة علينا' 
          });
        }
        prevPendingByUs[t.id] = t.amount;
      });

      s.archivedPendingFunds?.forEach(t => {
        if (t.dateSettled === dateStr) {
           let historyNetEffect = 0;
           if (t.history) {
             t.history.forEach(h => {
               if (!processedHistoryIds.has(h.id)) {
                 processedHistoryIds.add(h.id);
                 historyNetEffect += (h.type === 'add' ? h.amount : -h.amount);
                 entries.push({
                   id: h.id,
                   date: h.date,
                   description: `${t.name || (t.type === 'toUs' ? 'معلق لنا' : 'معلق علينا')} - ${h.type === 'add' ? 'إضافة' : h.type === 'sub' ? 'خصم' : 'رصيد افتتاحي'}`,
                   type: t.type === 'toUs'
                     ? (h.type === 'add' ? 'in' : h.type === 'sub' ? 'out' : 'in')
                     : (h.type === 'add' ? 'out' : h.type === 'sub' ? 'in' : 'out'),
                   amount: h.amount,
                   category: t.type === 'toUs' ? 'أموال معلقة لنا' : 'أموال معلقة علينا'
                 });
               }
             });
           }

           const prevToUs = prevPendingToUs[t.id];
           if (prevToUs !== undefined && prevToUs > 0 && t.type === 'toUs') {
             const remainingDelta = 0 - prevToUs - historyNetEffect;
             if (remainingDelta !== 0) {
                entries.push({ 
                  id: generateId(), 
                  date: dateStr, 
                  description: `${t.name || 'معلق لنا'} (تسوية/أرشيف)`, 
                  type: remainingDelta > 0 ? 'in' : 'out', 
                  amount: Math.abs(remainingDelta), 
                  category: 'أموال معلقة لنا' 
                });
             }
             prevPendingToUs[t.id] = 0;
           }
           const prevByUs = prevPendingByUs[t.id];
           if (prevByUs !== undefined && prevByUs > 0 && t.type === 'byUs') {
             const remainingDelta = 0 - prevByUs - historyNetEffect;
             if (remainingDelta !== 0) {
                entries.push({ 
                  id: generateId(), 
                  date: dateStr, 
                  description: `${t.name || 'معلق علينا'} (تسوية/أرشيف)`, 
                  type: remainingDelta > 0 ? 'out' : 'in', 
                  amount: Math.abs(remainingDelta), 
                  category: 'أموال معلقة علينا' 
                });
             }
             prevPendingByUs[t.id] = 0;
           }
        }
      });
    };

    chronologicalHistory.forEach(snap => processState(snap.state, snap.state.date));
    processState(state, state.date);

    return entries;
  };

  // =========================================================================
  // FINANCIAL REPORTS CALCULATIONS & HANDLERS (LEDGER, TRIAL, P&L, CASHFLOW)
  // =========================================================================
  const parseReportDate = (dateStr: string) => {
    const [day, month, year] = dateStr.split('/');
    return new Date(Number(year), Number(month) - 1, Number(day));
  };

  const getFilteredLedger = () => {
    const allEntries = generateLedgerEntries();
    const sortedEntries = allEntries.sort((a, b) => {
      try {
        const timeA = parseReportDate(a.date).getTime();
        const timeB = parseReportDate(b.date).getTime();
        if (timeA !== timeB) return timeA - timeB;
        if (a.category === 'رصيد أول المدة') return -1;
        if (b.category === 'رصيد أول المدة') return 1;
        return 0;
      } catch (err) {
        return 0;
      }
    });

    let runningBalance = 0;
    const balanceEntries = sortedEntries.map(e => {
      if (e.type === 'in') runningBalance += e.amount;
      if (e.type === 'out') runningBalance -= e.amount;
      return { ...e, balance: runningBalance };
    });

    const filteredLedger = balanceEntries.filter(entry => {
      try {
        const entryDate = parseReportDate(entry.date);
        const start = ledgerFilter.startDate ? new Date(ledgerFilter.startDate) : null;
        const end = ledgerFilter.endDate ? new Date(ledgerFilter.endDate) : null;
        
        let dateMatch = true;
        if (start) { start.setHours(0,0,0,0); dateMatch = dateMatch && entryDate >= start; }
        if (end) { end.setHours(23,59,59,999); dateMatch = dateMatch && entryDate <= end; }

        const categoryMatch = ledgerFilter.category === 'all' || entry.category === ledgerFilter.category;
        const searchMatch = !ledgerFilter.search || entry.description.toLowerCase().includes(ledgerFilter.search.toLowerCase());

        return dateMatch && categoryMatch && searchMatch;
      } catch (err) {
        return true;
      }
    });

    const filteredIn = filteredLedger.filter(e => e.type === 'in').reduce((sum, e) => sum + e.amount, 0);
    const filteredOut = filteredLedger.filter(e => e.type === 'out').reduce((sum, e) => sum + e.amount, 0);
    const filteredNeutral = filteredLedger.filter(e => e.category === 'أموال معلقة لنا' || e.category === 'أموال معلقة علينا').reduce((sum, e) => sum + e.amount, 0);

    return { filteredLedger, filteredIn, filteredOut, filteredNeutral };
  };

  const generateTrialBalance = () => {
    const { filteredLedger } = getFilteredLedger();
    const categoryBalances: Record<string, { inAmount: number; outAmount: number; netEffect: number }> = {};
    filteredLedger.forEach(e => {
      if (!categoryBalances[e.category]) {
        categoryBalances[e.category] = { inAmount: 0, outAmount: 0, netEffect: 0 };
      }
      if (e.type === 'in') {
        categoryBalances[e.category].inAmount += e.amount;
        categoryBalances[e.category].netEffect += e.amount;
      } else if (e.type === 'out') {
        categoryBalances[e.category].outAmount += e.amount;
        categoryBalances[e.category].netEffect -= e.amount;
      } else {
        categoryBalances[e.category].inAmount += e.amount;
        categoryBalances[e.category].netEffect += e.amount;
      }
    });
    return Object.entries(categoryBalances).map(([category, stats]) => ({
      category,
      debit: stats.inAmount,
      credit: stats.outAmount,
      balance: stats.netEffect
    }));
  };

  const generateProfitAndLoss = () => {
    const { filteredLedger } = getFilteredLedger();
    const revenuesList = filteredLedger.filter(e => e.category === 'مبيعات' || e.category === 'مردود مصروفات');
    const expensesList = filteredLedger.filter(e => e.category === 'مصروفات' || e.category === 'مرتجعات' || e.category === 'سداد شركات');
    const otherList = filteredLedger.filter(e => e.category !== 'مبيعات' && e.category !== 'مردود مصروفات' && e.category !== 'مصروفات' && e.category !== 'مرتجعات' && e.category !== 'سداد شركات');

    const totalRevenues = revenuesList.reduce((sum, e) => sum + e.amount, 0);
    const totalExpenses = expensesList.reduce((sum, e) => sum + e.amount, 0);
    
    let otherInflow = 0;
    let otherOutflow = 0;
    otherList.forEach(e => {
      if (e.type === 'in') otherInflow += e.amount;
      if (e.type === 'out') otherOutflow += e.amount;
    });

    const grossProfit = totalRevenues - totalExpenses;
    const netProfit = grossProfit + otherInflow - otherOutflow;

    return {
      totalRevenues,
      revenuesList,
      totalExpenses,
      expensesList,
      grossProfit,
      otherInflow,
      otherOutflow,
      netProfit
    };
  };

  const generateCashFlowTimeline = () => {
    const { filteredLedger } = getFilteredLedger();
    const dailyFlows: Record<string, { date: string; inflows: number; outflows: number; net: number; count: number; transactions: any[] }> = {};
    filteredLedger.forEach(e => {
      const key = e.date.split(' ')[0];
      if (!dailyFlows[key]) {
        dailyFlows[key] = { date: key, inflows: 0, outflows: 0, net: 0, count: 0, transactions: [] };
      }
      dailyFlows[key].count++;
      dailyFlows[key].transactions.push(e);
      if (e.type === 'in') {
        dailyFlows[key].inflows += e.amount;
        dailyFlows[key].net += e.amount;
      } else if (e.type === 'out') {
        dailyFlows[key].outflows += e.amount;
        dailyFlows[key].net -= e.amount;
      } else {
        dailyFlows[key].inflows += e.amount;
        dailyFlows[key].net += e.amount;
      }
    });
    return Object.values(dailyFlows).sort((a, b) => {
      try {
        return parseReportDate(a.date).getTime() - parseReportDate(b.date).getTime();
      } catch (err) {
        return 0;
      }
    });
  };

  const reportDownloadCSV = (headers: string[], rows: any[][], filename: string) => {
    const csvContent = "\ufeff" + [headers.join(","), ...rows.map(r => r.map(val => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportLedgerCSV = () => {
    const { filteredLedger } = getFilteredLedger();
    const headers = ['التاريخ', 'البيان', 'التصنيف', 'مدين (وارد)', 'دائن (منصرف)', 'الرصيد التراكمي'];
    const rows = filteredLedger.map(e => [
      e.date,
      e.description,
      e.category,
      e.type === 'in' ? e.amount : 0,
      e.type === 'out' ? e.amount : 0,
      e.balance
    ]);
    reportDownloadCSV(headers, rows, `تقرير_دفتر_الأستاذ_${ledgerFilter.startDate || 'البداية'}_إلى_${ledgerFilter.endDate || 'النهاية'}`);
  };

  const exportTrialBalanceCSV = () => {
    const tbData = generateTrialBalance();
    const headers = ['الحساب_التصنيف', 'إجمالي_المدين_الوارد', 'إجمالي_الدائن_المنصرف', 'صافي_الرصيد'];
    const rows = tbData.map(e => [e.category, e.debit, e.credit, e.balance]);
    reportDownloadCSV(headers, rows, `ميزان_المراجعة_${ledgerFilter.startDate || 'البداية'}_إلى_${ledgerFilter.endDate || 'النهاية'}`);
  };

  const exportPLCSV = () => {
    const pl = generateProfitAndLoss();
    const headers = ['البند', 'القيمة', 'النوع_التصنيف'];
    const rows = [
      ['مبيعات وإيرادات تشغيلية', pl.totalRevenues, 'إيرادات'],
      ['مصاريف وتكاليف تشغيلية', -pl.totalExpenses, 'تكاليف ومصروفات'],
      ['الربح التشغيلي الإجمالي', pl.grossProfit, 'إجمالي'],
      ['تحويلات وتتدفقات أخرى واردة', pl.otherInflow, 'أخرى واردة'],
      ['تحويلات وتتدفقات أخرى صادرة', -pl.otherOutflow, 'أخرى صادرة'],
      ['صافي الأرباح والخسائر التقديرية', pl.netProfit, 'صافي نهائي']
    ];
    reportDownloadCSV(headers, rows, `تقرير_الأرباح_والخسائر_${ledgerFilter.startDate || 'البداية'}_إلى_${ledgerFilter.endDate || 'النهاية'}`);
  };

  const exportCashFlowCSV = () => {
    const flows = generateCashFlowTimeline();
    const headers = ['التاريخ_اليومي', 'عدد_العمليات', 'التدفقات_الواردة', 'التدفقات_الصادرة', 'صافي_التدفق'];
    const rows = flows.map(e => [e.date, e.count, e.inflows, e.outflows, e.net]);
    reportDownloadCSV(headers, rows, `تدفقات_السيولة_اليومية_${ledgerFilter.startDate || 'البداية'}_إلى_${ledgerFilter.endDate || 'النهاية'}`);
  };

  const handlePrintFilteredLedger = () => {
    const { filteredLedger, filteredIn, filteredOut, filteredNeutral } = getFilteredLedger();
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html dir="rtl">
          <head>
            <title>تقرير دفتر الأستاذ</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap');
              body { 
                font-family: 'Cairo', sans-serif; 
                padding: 30px; 
                color: #1e293b;
                background: #fff;
              }
              .report-header {
                display: flex;
                justify-content: space-between;
                align-items: flex-start;
                border-bottom: 2px solid #0f172a;
                padding-bottom: 15px;
                margin-bottom: 30px;
              }
              .report-header h2 {
                margin: 0 0 10px 0;
                font-size: 28px;
                color: #0f172a;
              }
              table { 
                width: 100%; 
                border-collapse: collapse; 
                font-size: 14px;
              }
              th, td { 
                border: 1px solid #e2e8f0; 
                padding: 12px 10px; 
                text-align: right; 
              }
              th { 
                background-color: #f8fafc; 
                color: #475569;
                font-weight: 800;
              }
              .text-left { text-align: left; font-family: monospace; font-size: 15px; }
              .summary-grid { 
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 15px; 
                margin-bottom: 30px; 
              }
              .summary-card { 
                padding: 15px; 
                border: 1px solid #e2e8f0; 
                border-radius: 8px; 
                text-align: center;
                background: #f8fafc;
              }
              .summary-card span {
                display: block;
                font-size: 20px;
                font-weight: 800;
                font-family: monospace;
                margin-top: 5px;
              }
              .val-in { color: #059669; }
              .val-out { color: #e11d48; }
              .val-net { color: #2563eb; }
              
              @media print {
                body { padding: 0; }
                .no-print { display: none; }
                .summary-grid { display: none !important; }
              }
            </style>
          </head>
          <body>
            <div class="report-header" style="display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 12px; border-bottom: 2px solid #cbd5e1; margin-bottom: 20px;">
                <div style="flex: 1; text-align: right;">
                  <h2 style="font-size: 20px; font-weight: bold; color: #000; margin: 0;">${companyName}</h2>
                </div>
                <div style="flex: 2; text-align: center;">
                  <h2 style="font-size: 20px; font-weight: 800; margin: 0; display: inline-block; padding: 4px 16px; border: 2px solid #1e293b; border-radius: 4px; box-shadow: 2px 2px 0 0 #1e293b; background: white;">تقرير دفتر الأستاذ</h2>
                </div>
                <div style="flex: 1; text-align: left; display: flex; flex-direction: column; align-items: flex-end; gap: 4px;">
                  ${(ledgerFilter.startDate || ledgerFilter.endDate) ? `<div style="font-size: 13px; font-weight: bold; background: #f8fafc; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px;">الفترة: <span dir="ltr">${ledgerFilter.startDate || '-'} / ${ledgerFilter.endDate || '-'}</span></div>` : ''}
                  ${ledgerFilter.category !== 'all' ? `<div style="font-size: 13px; font-weight: bold; background: #f8fafc; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px;">القسم: ${ledgerFilter.category}</div>` : ''}
                  <div style="font-size: 13px; font-weight: bold; background: #f8fafc; border: 1px solid #e2e8f0; padding: 2px 6px; border-radius: 4px;">الطباعة: <span dir="ltr">${new Date().toLocaleString('ar-EG', {hour: '2-digit', minute:'2-digit'})}</span></div>
                </div>
              </div>
            
            <div class="summary-grid no-print">
              <div class="summary-card">
                <strong>إجمالي الوارد (مدين)</strong>
                <span class="val-in" dir="ltr">${formatNum(filteredIn)}</span>
              </div>
              <div class="summary-card">
                <strong>إجمالي المنصرف (دائن)</strong>
                <span class="val-out" dir="ltr">${formatNum(filteredOut)}</span>
              </div>
              <div class="summary-card">
                <strong>إجمالي المعلق</strong>
                <span dir="ltr" style="color: #d97706;">${formatNum(filteredNeutral)}</span>
              </div>
              <div class="summary-card">
                <strong>صافي الرصيد</strong>
                <span class="val-net" dir="ltr">${formatNum(filteredIn - filteredOut)}</span>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  ${ledgerPrintCols.date ? `<th>التاريخ</th>` : ''}
                  ${ledgerPrintCols.desc ? `<th style="width: 35%">البيان</th>` : ''}
                  ${ledgerPrintCols.category ? `<th>التصنيف</th>` : ''}
                  ${ledgerPrintCols.in ? `<th>مدين (وارد)</th>` : ''}
                  ${ledgerPrintCols.out ? `<th>دائن (منصرف)</th>` : ''}
                  ${ledgerPrintCols.bal ? `<th>الرصيد التراكمي</th>` : ''}
                </tr>
              </thead>
              <tbody>
                ${filteredLedger.map((e: any) => `
                  <tr>
                    ${ledgerPrintCols.date ? `<td>${e.date}</td>` : ''}
                    ${ledgerPrintCols.desc ? `<td><strong>${e.description}</strong></td>` : ''}
                    ${ledgerPrintCols.category ? `<td style="color: #64748b; font-size: 12px;">${e.category}</td>` : ''}
                    ${ledgerPrintCols.in ? `<td class="text-left val-in" dir="ltr">${e.type === 'in' ? formatNum(e.amount) : '-'}</td>` : ''}
                    ${ledgerPrintCols.out ? `<td class="text-left val-out" dir="ltr">${e.type === 'out' ? formatNum(e.amount) : '-'}</td>` : ''}
                    ${ledgerPrintCols.bal ? `<td class="text-left val-net font-bold" dir="ltr" style="background:#f8fafc;">${formatNum(e.balance)}</td>` : ''}
                  </tr>
                `).join('')}
                ${filteredLedger.length === 0 ? `<tr><td colspan="6" style="text-align:center; padding: 30px; color: #94a3b8;">لا توجد حركات مسجلة تطابق البحث</td></tr>` : ''}
              </tbody>
              ${filteredLedger.length > 0 ? `
              <tfoot style="background: #f1f5f9; font-weight: bold;">
                <tr>
                  <td colspan="${(ledgerPrintCols.date?1:0)+(ledgerPrintCols.desc?1:0)+(ledgerPrintCols.category?1:0)}" style="text-align: center;">الإجمالي النهائي</td>
                  ${ledgerPrintCols.in ? `<td class="text-left val-in" dir="ltr">${formatNum(filteredIn)}</td>` : ''}
                  ${ledgerPrintCols.out ? `<td class="text-left val-out" dir="ltr">${formatNum(filteredOut)}</td>` : ''}
                  ${ledgerPrintCols.bal ? `<td class="text-left val-net" dir="ltr">${formatNum(filteredIn - filteredOut)}</td>` : ''}
                </tr>
              </tfoot>
              ` : ''}
            </table>
            <script>
              window.onload = () => {
                setTimeout(() => window.print(), 500);
              };
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const handlePrintTrialBalance = () => {
    const tbData = generateTrialBalance();
    const totalDebit = tbData.reduce((sum, e) => sum + e.debit, 0);
    const goldTotalCredit = tbData.reduce((sum, e) => sum + e.credit, 0);
    const totalBal = totalDebit - goldTotalCredit;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html dir="rtl">
          <head>
            <title>ميزان المراجعة</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap');
              body { font-family: 'Cairo', sans-serif; padding: 30px; color: #1e293b; background: #fff; }
              .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 30px; }
              table { width: 100%; border-collapse: collapse; margin-top: 15px; }
              th, td { border: 1px solid #cbd5e1; padding: 12px; text-align: right; }
              th { background-color: #f1f5f9; font-weight: 800; }
              .mono { font-family: monospace; font-size: 15px; text-align: left; }
              .pos { color: #059669; }
              .neg { color: #e11d48; }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <h2 style="margin:0;">${companyName}</h2>
                <p style="color:#64748b; margin:5px 0 0 0;">ميزان المراجعة والمطابقة</p>
              </div>
              <div style="text-align:left;">
                <p style="margin:0; font-weight:bold;">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</p>
                ${(ledgerFilter.startDate || ledgerFilter.endDate) ? `<p style="margin:5px 0 0 0;">الفترة: ${ledgerFilter.startDate || '-'} إلى ${ledgerFilter.endDate || '-'}</p>` : ''}
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>اسم الحساب / التصنيف</th>
                  <th style="text-align:left;">إجمالي المدين (وارد)</th>
                  <th style="text-align:left;">إجمالي الدائن (منصرف)</th>
                  <th style="text-align:left;">صافي الرصيد</th>
                </tr>
              </thead>
              <tbody>
                ${tbData.map(e => `
                  <tr>
                    <td><strong>${e.category}</strong></td>
                    <td class="mono">${formatNum(e.debit)}</td>
                    <td class="mono">${formatNum(e.credit)}</td>
                    <td class="mono ${e.balance >= 0 ? 'pos' : 'neg'} font-bold">${formatNum(e.balance)}</td>
                  </tr>
                `).join('')}
              </tbody>
              <tfoot style="background:#f8fafc; font-weight:bold;">
                <tr>
                  <td>الإجمالي النهائي للأوزان</td>
                    <td class="mono">${formatNum(totalDebit)}</td>
                    <td class="mono">${formatNum(goldTotalCredit)}</td>
                    <td class="mono ${totalBal >= 0 ? 'pos' : 'neg'} font-bold">${formatNum(totalBal)}</td>
                </tr>
              </tfoot>
            </table>
            <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const handlePrintPL = () => {
    const pl = generateProfitAndLoss();
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html dir="rtl">
          <head>
            <title>قائمة الأرباح والخسائر التقديرية</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap');
              body { font-family: 'Cairo', sans-serif; padding: 30px; color: #1e293b; background: #fff; }
              .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 30px; }
              .section-title { font-weight:800; background:#f1f5f9; padding:8px 12px; margin:20px 0 10px 0; border-right:4px solid #4f46e5; }
              .row { display:flex; justify-content:space-between; padding:10px 12px; border-bottom:1px dashed #e2e8f0; font-size:15px; }
              .total-row { display:flex; justify-content:space-between; padding:12px 12px; background:#f8fafc; font-weight:bold; border-top:2px solid #1e293b; border-bottom:2px solid #1e293b; margin-top:10px; font-size:16px; }
              .mono { font-family: monospace; font-size: 15px; }
              .pos { color: #059669; }
              .neg { color: #e11d48; }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <h2 style="margin:0;">${companyName}</h2>
                <p style="color:#64748b; margin:5px 0 0 0;">الحسابات الختامية - قائمة الدخل التقديرية</p>
              </div>
              <div style="text-align:left;">
                <p style="margin:0; font-weight:bold;">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</p>
                ${(ledgerFilter.startDate || ledgerFilter.endDate) ? `<p style="margin:5px 0 0 0;">الفترة: ${ledgerFilter.startDate || '-'} إلى ${ledgerFilter.endDate || '-'}</p>` : ''}
              </div>
            </div>

            <div class="section-title">إيرادات النشاط التشغيلي</div>
            ${pl.revenuesList.length === 0 ? `<div class="row" style="color:#94a3b8;">لا توجد إيرادات مسجلة</div>` : pl.revenuesList.map(e => `
              <div class="row">
                <span>${e.description} (${e.category})</span>
                <span class="mono">${formatNum(e.amount)}</span>
              </div>
            `).join('')}
            <div class="total-row">
              <span>إجمالي الإيرادات التشغيلية</span>
              <span class="mono">${formatNum(pl.totalRevenues)}</span>
            </div>

            <div class="section-title">مصروفات وتكاليف المبيعات والتشغيل</div>
            ${pl.expensesList.length === 0 ? `<div class="row" style="color:#94a3b8;">لا توجد مصروفات أو تسويات مسجلة</div>` : pl.expensesList.map(e => `
              <div class="row">
                <span>${e.description} (${e.category})</span>
                <span class="mono" style="color:#e11d48;">- ${formatNum(e.amount)}</span>
              </div>
            `).join('')}
            <div class="total-row">
              <span>إجمالي المصاريف وتكاليف التشغيل</span>
              <span class="mono" style="color:#e11d48;">- ${formatNum(pl.totalExpenses)}</span>
            </div>

            <div class="section-title">أرباح ومجمل وفارق الهوامش</div>
            <div class="row">
              <span>الربح الإجمالي من العمليات التشغيلية (Revenues - Expenses)</span>
              <span class="mono ${pl.grossProfit >= 0 ? 'pos' : 'neg'} font-bold">${formatNum(pl.grossProfit)}</span>
            </div>
            <div class="row">
              <span>عمليات وتحويلات السيولة الأخرى الواردة</span>
              <span class="mono pos">+ ${formatNum(pl.otherInflow)}</span>
            </div>
            <div class="row">
              <span>عمليات وتحويلات السيولة الأخرى الصادرة</span>
              <span class="mono neg">- ${formatNum(pl.otherOutflow)}</span>
            </div>

            <div class="total-row" style="background:#4f46e5; color:#fff; border:none; margin-top:30px; font-size:18px; border-radius:4px;">
              <span>صافي الربح / (الخسارة) التقديرية</span>
              <span class="mono font-bold">${formatNum(pl.netProfit)}</span>
            </div>

            <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const handlePrintCashFlow = () => {
    const flows = generateCashFlowTimeline();
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html dir="rtl">
          <head>
            <title>كشف تدفقات السيولة اليومية</title>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;800&display=swap');
              body { font-family: 'Cairo', sans-serif; padding: 30px; color: #1e293b; background: #fff; }
              .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 30px; }
              table { width: 100%; border-collapse: collapse; margin-top: 15px; }
              th, td { border: 1px solid #cbd5e1; padding: 12px; text-align: right; }
              th { background-color: #f1f5f9; font-weight: 800; }
              .mono { font-family: monospace; font-size: 15px; }
              .pos { color: #059669; }
              .neg { color: #e11d48; }
            </style>
          </head>
          <body>
            <div class="header">
              <div>
                <h2 style="margin:0;">${companyName}</h2>
                <p style="color:#64748b; margin:5px 0 0 0;">كشف وتدفقات السيولة اليومية للمطابقة</p>
              </div>
              <div style="text-align:left;">
                <p style="margin:0; font-weight:bold;">التاريخ: ${new Date().toLocaleDateString('ar-EG')}</p>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>التاريخ</th>
                  <th style="text-align:center;">عدد العمليات</th>
                  <th style="text-align:left;">إجمالي الوارد (مدين)</th>
                  <th style="text-align:left;">إجمالي المنصرف (دائن)</th>
                  <th style="text-align:left;">صافي تدفق السيولة</th>
                </tr>
              </thead>
              <tbody>
                ${flows.map(e => `
                  <tr>
                    <td><strong>${e.date}</strong></td>
                    <td style="text-align:center;">${e.count}</td>
                    <td class="mono pos">${formatNum(e.inflows)}</td>
                    <td class="mono neg">${formatNum(e.outflows)}</td>
                    <td class="mono font-bold ${e.net >= 0 ? 'pos' : 'neg'}">${formatNum(e.net)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            <script>window.onload = () => setTimeout(() => window.print(), 500);</script>
          </body>
        </html>
      `);
      printWindow.document.close();
    }
  };

  const clearHistory = async () => {
    setConfirmDialog({
      message: 'هل أنت متأكد من مسح جميع السجلات بأرشيف الأيام السابقة والأموال المعلقة؟ لن يتأثر تقفيل اليوم الحالي المفتوح.',
      onConfirm: async () => {
        try {
          setState(prev => ({ ...prev, archivedPendingFunds: [] }));
          setHistory([]);
          safeLocalStorage.removeItem('treasury_history');
          showToast('تم مسح جميع السجلات بنجاح', 'success');
        } catch (error) {
          console.error(error);
          showToast('حدث خطأ أثناء مسح السجلات', 'error');
        }
      }
    });
  };

  const renderTable = (title: string, field: keyof AppState, icon: any, colorClass: string, isPending = false, canShowInSummary = false) => (
    <DynamicTable 
      title={title} 
      field={field}
      data={state[field]} 
      icon={icon} 
      colorClass={colorClass} 
      onAdd={() => addTransaction(field)}
      onUpdate={(id: string, key: string, val: any) => updateTransaction(field, id, key as any, val)}
      onRemove={(id: string) => removeTransaction(field, id)}
      onReorder={isPending ? (id: string, direction: 'up'|'down') => handleReorderTransaction(field, id, direction) : undefined}
      onTogglePin={isPending ? undefined : (id: string) => togglePin(field, id)}
      onToggleSummary={canShowInSummary ? (id: string) => toggleSummary(field, id) : undefined}
      onArchive={isPending ? (id: string) => archivePendingFund(field as any, id) : undefined}
      onManage={isPending ? (item: Transaction) => setManagingFund({ item, field: field as any }) : undefined}
      sumTransactions={sumTransactions}
      formatNum={formatNum}
      savedNames={state.savedNames?.[field as keyof AppState['savedNames']] || []}
      onSaveName={addSavedName}
    />
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8" dir="rtl">
        <div className="max-w-[1600px] mx-auto opacity-60">
          {/* Header Skeleton */}
          <div className="flex flex-col sm:flex-row justify-between items-center mb-8 gap-4">
            <div className="h-10 w-48 bg-slate-200 dark:bg-slate-800 rounded-[4px] animate-pulse"></div>
            <div className="flex gap-3">
              <div className="h-10 w-10 bg-slate-200 dark:bg-slate-800 rounded-full animate-pulse"></div>
              <div className="h-10 w-32 bg-slate-200 dark:bg-slate-800 rounded-[4px] animate-pulse"></div>
            </div>
          </div>

          {/* Nav Skeleton */}
          <div className="flex gap-2 overflow-x-hidden mb-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
               <div key={i} className="h-12 w-28 bg-slate-200 dark:bg-slate-800 rounded-[4px] animate-pulse shrink-0"></div>
            ))}
          </div>

          {/* Layout Skeleton */}
          <div className="flex flex-col xl:flex-row gap-6">
            {/* Main Content Area */}
            <div className="w-full xl:w-2/3 flex flex-col gap-6">
              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="bg-white dark:bg-slate-900 h-28 rounded-[4px] border border-slate-200 dark:border-slate-800 shadow-sm animate-pulse">
                    <div className="p-4 flex flex-col gap-3">
                      <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800 rounded-[4px]"></div>
                      <div className="h-6 w-3/4 bg-slate-200 dark:bg-slate-700 rounded-[4px] mt-2"></div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Big Section */}
              <div className="bg-white dark:bg-slate-900 rounded-[4px] border border-slate-200 dark:border-slate-800 shadow-sm min-h-[300px] animate-pulse p-6">
                 <div className="h-5 w-40 bg-slate-200 dark:bg-slate-800 rounded-[4px] mb-6"></div>
                 <div className="flex flex-col gap-4">
                   {[1, 2, 3].map(i => (
                     <div key={i} className="h-16 w-full bg-slate-100 dark:bg-slate-800/50 rounded-[4px]"></div>
                   ))}
                 </div>
              </div>
            </div>

            {/* Sidebar Skeleton */}
            <div className="w-full xl:w-1/3 flex flex-col gap-4">
               <div className="bg-white dark:bg-slate-900 rounded-[4px] border border-slate-200 dark:border-slate-800 shadow-sm min-h-[500px] animate-pulse p-6">
                 <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded-[4px] mb-6"></div>
                 <div className="flex justify-center mb-8">
                   <div className="h-32 w-32 bg-slate-100 dark:bg-slate-800/50 rounded-full"></div>
                 </div>
                 <div className="flex flex-col gap-3">
                   {[1, 2, 3, 4, 5].map(i => (
                     <div key={i} className="flex justify-between items-center bg-slate-50 dark:bg-slate-800/20 p-3 rounded-[4px]">
                       <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded-[4px]"></div>
                       <div className="h-4 w-16 bg-slate-200 dark:bg-slate-700 rounded-[4px]"></div>
                     </div>
                   ))}
                 </div>
               </div>
            </div>
          </div>
        </div>
        
        {/* Centered spinner overlay just to be sure user knows it's loading */}
        <div className="fixed inset-0 flex flex-col items-center justify-center pointer-events-none z-50">
           <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md p-6 rounded-[4px] shadow-xl flex flex-col items-center gap-4">
             <div className="relative">
               <div className="animate-spin rounded-full h-12 w-12 border-4 border-slate-200 dark:border-slate-700"></div>
               <div className="absolute top-0 left-0 animate-spin rounded-full h-12 w-12 border-4 border-brand-500 border-t-transparent"></div>
               <Calculator size={20} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-brand-500 dark:text-brand-500" />
             </div>
             <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">جاري تحميل البيانات...</p>
           </div>
        </div>
      </div>
    );
  }

  if (!user && !skipLogin) {
    return (
      <div className="fixed inset-0 bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-200 flex flex-col justify-center items-center p-4 selection:bg-slate-200 dark:selection:bg-slate-800/500 selection:text-black dark:text-white print:text-black" dir="rtl">
        <div className="absolute inset-0 opacity-10" style={{
          backgroundImage: 'radial-gradient(circle at 50% 50%, #1A1A1A 0%, transparent 60%), linear-gradient(0deg, transparent 24%, rgba(255, 255, 255, .1) 25%, rgba(255, 255, 255, .1) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .1) 75%, rgba(255, 255, 255, .1) 76%, transparent 77%, transparent)',
          backgroundSize: '100% 100%, 50px 50px, 50px 50px'
        }}></div>
        <div className="z-10 bg-white dark:bg-slate-900 print:bg-white/95 backdrop-blur-2xl rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-white/80 ring-1 ring-slate-900/5 w-full max-w-sm overflow-hidden flex flex-col text-slate-800 dark:text-slate-200 relative">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
            <h3 className="font-bold text-slate-800 dark:text-slate-200 text-lg flex items-center gap-2">
              <LogIn className="text-slate-900 dark:text-white tracking-tight" size={24} />
              {isSignUp ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}
            </h3>
            <button onClick={() => setSkipLogin(true)} className="text-slate-700 dark:text-slate-300 px-3 py-1.5 bg-slate-200 dark:bg-slate-800 rounded-[4px] text-sm font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors">
              تخطي
            </button>
          </div>
          <div className="p-6 pb-8">
            {authError && (
              <div className="mb-4 bg-red-50 text-red-700 p-3 rounded-[4px] text-[15px] font-bold border border-red-200 flex items-center gap-2">
                <AlertCircle size={18} className="shrink-0" />
                {authError}
              </div>
            )}
            <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4">
              <div>
                <label className="block text-[15px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 print:bg-white rounded-[4px] px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all font-mono shadow-sm"
                />
              </div>
              <div>
                <label className="block text-[15px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">كلمة المرور</label>
                <input
                  type="password"
                  required
                  dir="ltr"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  className="w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 print:bg-white rounded-[4px] px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all font-mono shadow-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-brand-500 text-white border-none hover:bg-blue-700 text-white font-bold py-3.5 px-4 rounded-[4px] mt-2 hover:bg-slate-800 transition-all shadow-sm active:scale-95 flex justify-center items-center gap-2"
              >
                <LogIn size={20} /> {isSignUp ? 'إنشاء الحساب' : 'دخول'}
              </button>
            </form>

            <div className="mt-5 relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-700"></div>
              </div>
              <div className="relative flex justify-center text-[15px]">
                <span className="px-3 bg-white dark:bg-slate-900 print:bg-white text-slate-500 dark:text-slate-400 font-medium text-xs">أو</span>
              </div>
            </div>

            <button
              onClick={handleGoogleLogin}
              className="mt-5 w-full bg-white dark:bg-slate-900 print:bg-white border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold py-3 px-4 rounded-[4px] hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50 transition-all active:scale-95 flex items-center justify-center gap-3 shadow-sm"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              المتابعة بواسطة Google
            </button>

            <div className="mt-6 text-center">
              <button
                onClick={() => { setIsSignUp(!isSignUp); setAuthError(''); }}
                className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-white tracking-tight font-bold transition-colors text-[15px]"
              >
                {isSignUp ? 'لدي حساب بالفعل، تسجيل الدخول' : 'جديد؟ قم بإنشاء حساب'}
              </button>
            </div>
          </div>
        </div>
        <div className="mt-8 text-center text-white/50 text-xs font-medium z-10">
          تم التطوير بواسطة <span className="font-bold text-white/80">Eng. Khaled Rizk</span> &copy; {new Date().getFullYear()}
        </div>
      </div>
    );
  }

  if (user && userProfile && userProfile.status === 'pending') {
    return (
      <div className="min-h-screen bg-[#f4f4f6] dark:bg-slate-900 text-slate-800 dark:text-slate-100" dir="rtl">
        <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-2xl p-8  rounded-[4px] shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-white/80 ring-1 ring-slate-900/5 max-w-md w-full text-center">
          <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={32} />
          </div>
          <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-2">حسابك قيد المراجعة</h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6 font-medium">يرجى الانتظار حتى تقوم الإدارة بمراجعة حسابك وتفعيله للتمكن من الدخول للخزينة الفعالة.</p>
          <button onClick={handleLogout} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:text-slate-300 underline font-bold mt-2">تسجيل الخروج</button>
        </div>
      </div>
    );
  }

  const activePos = state.posData.find(p => p.id === activeNetworkPosId);

  if (currentAppView === 'launcher') {
    return (
      <>
      <div className="fixed inset-0 bg-slate-950 text-slate-100 overflow-hidden flex flex-col transition-colors duration-200" dir="rtl">
        {/* Abstract Background pattern */}
        <div className="absolute inset-0 opacity-15" style={{
          backgroundImage: 'radial-gradient(circle at 50% 50%, #1e1b4b 0%, transparent 60%), linear-gradient(0deg, transparent 24%, rgba(255, 255, 255, .05) 25%, rgba(255, 255, 255, .05) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .05) 75%, rgba(255, 255, 255, .05) 76%, transparent 77%, transparent), linear-gradient(90deg, transparent 24%, rgba(255, 255, 255, .05) 25%, rgba(255, 255, 255, .05) 26%, transparent 27%, transparent 74%, rgba(255, 255, 255, .05) 75%, rgba(255, 255, 255, .05) 76%, transparent 77%, transparent)',
          backgroundSize: '100% 100%, 50px 50px, 50px 50px'
        }}></div>

        {/* Status Bar */}
        <div className="relative z-10 shrink-0 flex justify-between items-center px-6 py-4 border-b border-slate-900 bg-slate-900/80 backdrop-blur-xl text-slate-100 transition-colors">
          <div className="flex items-center gap-3">
             <div className={`h-10 relative flex items-center bg-slate-900/50 text-white rounded px-2 border border-slate-800`}>
               <img src={currentLogo} alt={companyName || "Cash Manager"} style={{ height: `${Math.min(logoSize, 32)}px` }} className="max-w-full object-contain" referrerPolicy="no-referrer" />
             </div>
             <div>
               <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2 leading-none">
                 <span className="text-[10px] text-emerald-400 bg-white/10 border border-white/10 px-1.5 py-0.5 rounded font-bold tracking-widest font-mono uppercase">ERP</span>
               </h1>
             </div>
          </div>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))} 
              className="flex items-center justify-center text-slate-400 hover:text-white w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 transition-colors active:scale-95" 
              title={theme === 'dark' ? 'تغيير للوضع الفاتح' : 'تغيير للوضع الداكن'}
            >
              {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} className="text-amber-400" /> : <Moon size={18} strokeWidth={1.5} />}
            </button>

            <div className="flex flex-col items-end gap-0.5 text-slate-300">
              <span className="text-sm font-bold tracking-wide font-mono">{new Date().toLocaleTimeString('ar-SA', { hour12: true, hour: '2-digit', minute: '2-digit' })}</span>
              <div className="text-[11px] font-medium opacity-80">
                {new Date().toLocaleDateString('ar-SA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex-1 flex flex-col pb-6 justify-between overflow-y-auto">

          {/* Apps Grid (TOP) */}
          <div className="pt-8 grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-x-4 gap-y-8 px-6 max-w-4xl mx-auto w-full">
            {/* Treasury App (Cash Manager) */}
            <button 
              onClick={() => setCurrentAppView('treasury')}
              className="flex flex-col items-center gap-2 group active:scale-95 transition-all"
            >
              <div className="w-[72px] h-[72px] bg-slate-900 hover:bg-slate-900/80 rounded-[18px] shadow-xl border border-slate-800 flex flex-col items-center justify-center overflow-hidden transition-all group-hover:shadow-2xl group-hover:-translate-y-1">
                <Wallet size={30} className="text-emerald-400 drop-shadow-xs" />
              </div>
              <span className="text-xs font-bold drop-shadow-xs tracking-wide text-slate-300 group-hover:text-white">Cash Manager</span>
            </button>

            {/* Attendance App */}
            <button 
              onClick={() => setCurrentAppView('attendance')}
              className="flex flex-col items-center gap-2 group active:scale-95 transition-all"
            >
              <div className="w-[72px] h-[72px] bg-slate-900 hover:bg-slate-900/80 rounded-[18px] shadow-xl border border-slate-800 flex flex-col items-center justify-center overflow-hidden transition-all group-hover:shadow-2xl group-hover:-translate-y-1">
                <CalendarDays size={30} className="text-blue-400 drop-shadow-xs" />
              </div>
              <span className="text-xs font-bold drop-shadow-xs tracking-wide text-slate-300 group-hover:text-white">كشف الدوام</span>
            </button>

            {/* Dummy Apps */}
            {[
              { name: 'المبيعات', icon: Receipt, disabled: true },
              { name: 'المخازن', icon: BookOpen, disabled: true },
              { name: 'الموظفين', icon: LogIn, disabled: true },
              { name: 'التحليلات', icon: BarChart3, disabled: true },
              { name: 'المشتريات', icon: Wallet, disabled: true },
              { name: 'الإعدادات', icon: Settings, disabled: false, action: () => setShowSettingsModal(true) }
            ].map((app, idx) => (
              <button 
                key={idx}
                onClick={app.action}
                className={`flex flex-col items-center gap-2 group transition-all ${app.disabled ? 'opacity-40 cursor-not-allowed' : 'opacity-100 active:scale-95'}`}
              >
                <div className={`w-[72px] h-[72px] rounded-[18px] shadow-lg border flex items-center justify-center ${app.disabled ? 'bg-slate-950/40 border-slate-900/60' : 'bg-slate-900 hover:bg-slate-900/80 border-slate-800 hover:-translate-y-1 hover:shadow-2xl transition-all'}`}>
                  <app.icon size={28} className={`${app.disabled ? 'text-slate-600' : 'text-slate-400 group-hover:text-slate-200'} drop-shadow-xs`} />
                </div>
                <span className={`text-xs font-bold drop-shadow-xs tracking-wide ${app.disabled ? 'text-slate-600' : 'text-slate-300 group-hover:text-white'}`}>{app.name}</span>
              </button>
            ))}
          </div>

          <div className="text-center text-slate-600 text-[11px] font-medium mt-auto w-full">
            تم التطوير بواسطة <span className="font-bold text-slate-500 tracking-wide text-xs">Eng. Khaled Rizk</span>
          </div>
        </div>
      </div>
      
      <SettingsModalComponent
        show={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        companyName={companyName}
        setCompanyName={setCompanyName}
        appLogoUrl={appLogoUrl}
        setAppLogoUrl={setAppLogoUrl}
        faviconLogoUrl={faviconLogoUrl}
        setFaviconLogoUrl={setFaviconLogoUrl}
        pwaLogoUrl={pwaLogoUrl}
        setPwaLogoUrl={setPwaLogoUrl}
        printLogoUrl={printLogoUrl}
        setPrintLogoUrl={setPrintLogoUrl}
        logoSize={logoSize}
        setLogoSize={setLogoSize}
        logoPosition={logoPosition}
        setLogoPosition={setLogoPosition}
        logoBg={logoBg}
        setLogoBg={setLogoBg}
        theme={theme}
        setTheme={setTheme}
        uiScale={uiScale}
        setUiScale={setUiScale}
        thermalMargins={thermalMargins}
        setThermalMargins={setThermalMargins}
        clearHistory={clearHistory}
        branches={branches}
        adminUsers={adminUsers}
        handleUpdateBranch={handleUpdateBranch}
        handleDeleteBranch={handleDeleteBranch}
        handleUpdateUser={handleUpdateUser}
        setShowAddBranchModal={setShowAddBranchModal}
        user={user}
        userProfile={userProfile}
        savedNames={state?.savedNames || {}}
        addSavedName={addSavedName}
        removeSavedName={removeSavedName}
        handleSaveCompanySettings={handleSaveCompanySettingsToDb}
        isSavingSettings={isSavingSettings}
      />
      </>
    );
  }

  if (currentAppView === 'attendance') {
    return (
      <AttendanceSheet 
        onClose={() => setCurrentAppView('launcher')} 
        defaultBranch={currentBranchId ? branches.find(b => b.id === currentBranchId)?.name : null}
      />
    );
  }

  return (
    <div className={`min-h-screen pb-24 md:pb-0 bg-slate-50 text-slate-800 dark:bg-slate-900 dark:text-slate-200 font-sans selection:bg-brand-100 selection:text-brand-900 print:text-black ${printView !== "none" ? "print:bg-white dark:bg-slate-900" : ""} `} dir="rtl">
      <div style={{ zoom: uiScale }}>
      <div className={printView !== 'none' ? 'print:hidden' : ''}>
        <div className="sticky top-0 z-50 bg-[#0d182a] text-white print:hidden transition-all shadow-md px-4">
        <div className="max-w-7xl mx-auto px-2 md:px-4">
          <div className="flex justify-between items-center h-14 md:h-16">
            {/* Logo/Name on the right side (RTL start) */}
            <div className={`flex items-center gap-3 ${logoPosition === 'center' ? 'mx-auto' : logoPosition === 'left' ? 'flex-row-reverse' : ''}`}>
              <button 
                onClick={() => setCurrentAppView('launcher')}
                className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center hover:bg-white/10 text-white rounded-[3px] transition-all"
                title="الرئيسية (Cash Manager)"
              >
                <ArrowRight size={18} />
              </button>
              
              <div className="flex items-center py-1">
                <div className={`h-11 md:h-13 ${logoBg === 'transparent' ? 'bg-transparent' : logoBg === 'dark' ? 'bg-slate-900 text-white border border-slate-700' : 'bg-white text-slate-900 ring-1 ring-white/10'} rounded-[6px] px-3 flex items-center justify-center overflow-hidden shadow-xs transition-all duration-300`}>
                  <img 
                    src={currentLogo} 
                    alt={companyName || "Cash Manager"} 
                    style={{ height: `${logoSize}px` }} 
                    className="max-w-full object-contain" 
                    referrerPolicy="no-referrer" 
                  />
                </div>
              </div>
            </div>
            
            {/* Action Buttons on the left side (RTL end) */}
            <div className="flex items-center gap-2 md:gap-3 justify-end">
              
              {!user ? (
                <button onClick={() => setShowAuthModal(true)} className="flex items-center gap-2 btn-primary">
                  <LogIn size={18} /> <span className="text-[15px] sm:text-base hidden sm:inline">تسجيل الدخول</span>
                </button>
              ) : (
                <>
                  {/* Connection Status Indicator */}
                  <div 
                    className={`flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border transition-all ${
                      isOnline 
                        ? 'bg-emerald-950/40 text-emerald-400 border-emerald-800/40' 
                        : 'bg-rose-950/40 text-rose-400 border-rose-800/40 animate-pulse'
                    }`}
                    title={isOnline ? 'متصل سحابياً' : 'مزامنة تلقائية دون اتصال'}
                  >
                    <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-rose-500 animate-ping'}`}></span>
                    <span className="hidden sm:inline text-[10px]">{isOnline ? 'متصل سحابياً' : 'مزامنة تلقائية دون اتصال'}</span>
                  </div>

                  <button 
                    onClick={() => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'))} 
                    className="flex items-center justify-center text-slate-400 hover:text-white w-9 h-9 rounded-full hover:bg-slate-800/60 transition-colors active:scale-95" 
                    title={theme === 'dark' ? 'تغيير للوضع الفاتح' : 'تغيير للوضع الداكن'}
                  >
                    {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} className="text-amber-400" /> : <Moon size={18} strokeWidth={1.5} />}
                  </button>
                  <button onClick={() => setShowCalculator(true)} className={`flex items-center justify-center w-9 h-9 rounded-full transition-colors active:scale-95 ${showCalculator ? 'bg-slate-700/80 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/60'}`} title="آلة حاسبة">
                    <Calculator size={18} strokeWidth={1.5} />
                  </button>
                  <button onClick={() => setShowSettingsModal(true)} className="flex items-center justify-center text-slate-400 hover:text-white w-9 h-9 rounded-full hover:bg-slate-800/60 transition-colors active:scale-95" title="إعدادات">
                    <Settings size={18} strokeWidth={1.5} />
                  </button>
                  <button onClick={handleLogout} className="flex items-center justify-center text-slate-400 hover:text-rose-400 w-9 h-9 rounded-full hover:bg-rose-950/20 transition-colors active:scale-95" title="تسجيل الخروج">
                    <LogOut size={18} strokeWidth={1.5} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
 
       <div id="export-container" className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 ${isExporting ? 'bg-white dark:bg-slate-900 print:bg-white' : ''}`}>
         {isExporting && (
           <div className="text-center mb-8 pb-4 border-b border-slate-200 dark:border-slate-700/80">
             <h1 className="text-2xl font-bold text-slate-900 dark:text-white">الخزينة الذكية - تقرير التسوية</h1>
             <p className="text-slate-500 dark:text-slate-400 mt-2">تاريخ: {state.date}</p>
             <p className="text-slate-500 dark:text-slate-400">نوع التقرير: {exportMode === 'detailed' ? 'مفصل' : 'ملخص'}</p>
           </div>
         )}
 
         {(!isExporting || exportMode === 'detailed') && (!userProfile || userProfile.role !== 'admin' || currentBranchId) && (
           <div className="pro-card p-2 px-3 mb-5 flex flex-wrap gap-3 items-center justify-between print:hidden bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80 shadow-xs rounded-md">
             <div className="flex flex-wrap items-center gap-4 sm:gap-6">
               <div className="flex items-center gap-1.5">
                 <CalendarDays size={13} className="text-slate-400 dark:text-slate-500" />
                 <label className="font-bold text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">التاريخ:</label>
                 <Input value={state.date} onChange={(e: any) => updateField('date', e.target.value)} className="w-28 text-center font-bold text-xs h-7 py-0.5 px-2" />
               </div>
               
               <div className="w-px h-5 bg-slate-200 dark:bg-slate-700/80 hidden sm:block"></div>
               
               <div className="flex items-center gap-1.5">
                 <Coins size={13} className="text-slate-400 dark:text-slate-500" />
                 <label className="font-bold text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">رصيد أول المدة:</label>
                 <Input type="number" value={state.previousBalance !== undefined ? Math.round(state.previousBalance * 100) / 100 : ''} onChange={(e: any) => updateField('previousBalance', Number(e.target.value))} className="w-24 text-left font-bold text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-xs h-7 py-0.5 px-2" dir="ltr" />
               </div>

               {userProfile?.role === 'admin' && (
                 <>
                   <div className="w-px h-5 bg-slate-200 dark:bg-slate-700/80 hidden md:block"></div>
                    <div className="flex items-center gap-1.5">
                      <Building2 size={13} className="text-slate-400 dark:text-slate-500" />
                      <label className="font-bold text-slate-600 dark:text-slate-400 text-xs whitespace-nowrap">الفرع:</label>
                      <select value={currentBranchId || ""} 
                        onChange={(e) => {
                          setCurrentBranchId(e.target.value || null);
                          if (e.target.value) {
                            loadBranchData(e.target.value);
                          } else {
                            setState(getInitialState());
                            setHistory([]);
                          }
                        }}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs rounded-[4px] px-2 h-7 outline-none font-bold hover:bg-white dark:hover:bg-slate-800 transition-all cursor-pointer shadow-sm min-w-[120px]"
                      >
                        <option value="">-- اختر الشركة والفرع --</option>
                        {branches.map(b => (
                          <option key={b.id} value={b.id}>
                            {b.companyName ? b.companyName + " - " + b.name : b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap md:justify-end w-full md:w-auto border-t md:border-t-0 pt-2.5 md:pt-0 mt-1.5 md:mt-0 border-slate-100 dark:border-slate-700">
                <button 
                  onClick={handleSave} 
                  disabled={saving} 
                  className={`flex items-center gap-1 px-3 h-7 text-xs rounded-full transition-all font-bold active:scale-95 shadow-xs ${
                    saving 
                      ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40' 
                      : 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-700 dark:hover:bg-emerald-800 text-white'
                  }`}
                >
                  {saving ? <Save size={13} className="animate-pulse" /> : <CheckCircle2 size={13} />}
                  <span>{saving ? 'جاري الحفظ...' : 'حفظ'}</span>
                </button>

                <button 
                  onClick={() => setShowExportModal(true)} 
                  className="flex items-center gap-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 px-3 h-7 text-xs rounded-full transition-all font-bold active:scale-95 shadow-xs"
                >
                  <Printer size={13} /> 
                  <span>تصدير</span>
                </button>

                <button 
                  onClick={handleNewDay} 
                  className="flex items-center gap-1 bg-brand-600 hover:bg-brand-700 dark:bg-brand-700 dark:hover:bg-brand-800 text-white px-3 h-7 text-xs rounded-full transition-all font-bold active:scale-95 shadow-xs"
                >
                  <FilePlus size={13} /> 
                  <span>يوم جديد</span>
                </button>
              </div>
            </div>
          )}

        <div className={`flex flex-col lg:flex-row gap-8 ${isExporting && exportMode === 'summary' ? 'justify-center' : ''}`}>
          {(!isExporting || exportMode === 'detailed') && (
            <div className="flex-1 min-w-0 print:w-full">
              {(!isExporting && (!userProfile || userProfile.role !== 'admin' || currentBranchId)) && (() => {
                const mainNavCategories = [
                  {
                    id: 'group_main',
                    title: 'الرئيسية والجرد',
                    icon: Activity,
                    subTabs: [
                      { id: 'dashboard', label: 'الرئيسية', icon: Activity },
                      { id: 'cash', label: 'جرد العملات والكاش', icon: Wallet },
                      { id: 'shift', label: 'إغلاق الوردية', icon: Clock }
                    ]
                  },
                  {
                    id: 'group_tx',
                    title: 'المعاملات اليومية',
                    icon: Receipt,
                    subTabs: [
                      { id: 'sales', label: 'المبيعات والـ POS', icon: Receipt },
                      { id: 'payments', label: 'المدفوعات والمصروفات', icon: ArrowUpRight },
                      { id: 'bank_deposits', label: 'الإيداعات البنكية', icon: Building2 },
                      { id: 'pending', label: 'الأموال المعلقة', icon: AlertCircle }
                    ]
                  },
                  {
                    id: 'group_audit',
                    title: 'الرقابة والمطابقة',
                    icon: ShieldAlert,
                    subTabs: [
                      { id: 'audit_alerts', label: 'مطابقة العجز والزيادة', icon: ShieldAlert },
                      { id: 'audit_logs', label: 'سجل التعديلات والأنشطة', icon: History }
                    ]
                  },
                  {
                    id: 'group_ledger',
                    title: 'الذمم والحسابات',
                    icon: UserCheck,
                    subTabs: [
                      { id: 'ledger_accounts', label: 'كشف حسابات الذمم والعملاء', icon: UserCheck }
                    ]
                  },
                  {
                    id: 'group_reports',
                    title: 'التقارير والتحليلات',
                    icon: BarChart3,
                    subTabs: [
                      { id: 'ledger', label: 'القوائم المالية والختامية', icon: BarChart3 },
                      { id: 'history', label: 'سجل الأيام السابقة', icon: CalendarDays },
                      { id: 'multi_analytics', label: 'مقارنة أداء الفروع', icon: Sparkles }
                    ]
                  }
                ];

                const currentGroup = mainNavCategories.find(cat => cat.subTabs.some(st => st.id === activeTab)) || mainNavCategories[0];

                return (
                  <div className="mb-6 space-y-3 print:hidden">
                    {/* Primary 5 Clean Group Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 bg-slate-100/80 dark:bg-slate-800/60 p-1.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/60">
                      {mainNavCategories.map(group => {
                        const isGroupActive = group.id === currentGroup.id;
                        const GroupIcon = group.icon;
                        return (
                          <button
                            key={group.id}
                            onClick={() => setActiveTab(group.subTabs[0].id as any)}
                            className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all text-center ${
                              isGroupActive 
                                ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700' 
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/50'
                            }`}
                          >
                            <GroupIcon size={17} className={isGroupActive ? 'text-brand-600 dark:text-brand-400' : 'text-slate-500'} />
                            <span>{group.title}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Secondary Sub-Navigation Pills (if group has multiple subTabs) */}
                    {currentGroup.subTabs.length > 1 && (
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide pt-1">
                        <span className="text-xs font-bold text-slate-400 dark:text-slate-500 shrink-0 ml-1">الأقسام:</span>
                        {currentGroup.subTabs.map(sub => {
                          const isSubActive = activeTab === sub.id;
                          const SubIcon = sub.icon;
                          return (
                            <button
                              key={sub.id}
                              onClick={() => setActiveTab(sub.id as any)}
                              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                                isSubActive
                                  ? 'bg-brand-600 text-white shadow-sm'
                                  : 'bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200/70 dark:border-slate-700/50'
                              }`}
                            >
                              <SubIcon size={15} />
                              <span>{sub.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="print:block">
                {userProfile?.role === 'admin' && !currentBranchId && activeTab !== 'admin' && activeTab !== 'settings' ? (
                  <div className="bg-white dark:bg-slate-900 print:bg-white/90 backdrop-blur-2xl rounded-[4px] shadow-xl border border-slate-200 dark:border-slate-700/60 p-8 sm:p-12 mb-8 text-center mt-4">
                    <div className="w-24 h-24 bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white tracking-tight rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-200 dark:border-slate-700/50">
                       <Database size={48} />
                    </div>
                    <h2 className="text-3xl font-black text-slate-800 dark:text-slate-200 mb-4 tracking-tight">اختر الفرع للبدء</h2>
                    <p className="text-slate-600 dark:text-slate-400 font-medium text-base mb-10 max-w-xl mx-auto leading-relaxed">بصفتك مديراً للنظام، يجب عليك اختيار الفرع الذي تود استعراض أو إدخال بيانات الخزينة والمبيعات الخاصة به.</p>
                    
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-4">
                      <select 
                        value=""
                        onChange={(e) => {
                          setCurrentBranchId(e.target.value || null);
                          if (e.target.value) {
                            loadBranchData(e.target.value);
                          }
                        }}
                        className="bg-slate-50 dark:bg-slate-800/50 border-2 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white text-lg rounded-[4px] focus:ring-4 focus:ring-brand-500/20 focus:border-brand-500 block w-full sm:w-[400px] px-6 py-4 outline-none font-bold shadow-sm transition-all hover:bg-white dark:bg-slate-900 print:bg-white hover:border-slate-400 cursor-pointer"
                      >
                        <option value="" disabled>-- الرجاء الضغط لاختيار الفرع --</option>
                        {branches.filter(b => !b.deleted).map(b => (
                          <option key={b.id} value={b.id}>{b.name}</option>
                        ))}
                      </select>
                    </div>
                    {branches.length === 0 && (
                       <button onClick={() => setShowSettingsModal(true)} className="text-rose-500 font-bold mb-4 bg-rose-50 p-4 rounded-[4px] inline-block hover:bg-rose-100 transition-all">لا توجد فروع مضافة في النظام حالياً. اضغط هنا لفتح الإعدادات وإضافة فروع ⚙️</button>
                    )}
                    
                    <div className="mt-10 pt-8 border-t border-slate-100 dark:border-slate-850">
                      <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">أو يمكنك إدارة النظام والنسخ الاحتياطي عبر قائمة الإعدادات العلوية</p>
                    </div>
                  </div>
                ) : (
                <>
                {activeTab === 'dashboard' && (                  <div className="space-y-6 mb-8 print:hidden">
                    
                    {/* 1. Header & Quick Status Strip */}
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                      <div className="space-y-1 text-right">
                        <span className="text-[11px] font-extrabold text-brand-600 dark:text-brand-400 uppercase tracking-widest bg-brand-50 dark:bg-brand-950/40 px-3 py-1 rounded-full">
                          لوحة القيادة والمراقبة
                        </span>
                        <h2 className="text-xl md:text-2xl font-black text-slate-850 dark:text-white pt-1">
                          ملخص الأداء المالي اليومي وحركة الصندوق
                        </h2>
                        <p className="text-xs text-slate-400 dark:text-slate-500 font-bold">
                          أهلاً بك مجدداً في نظام إدارة النقدية والخزائن الذكي. هنا تجد تحليلاً متكاملاً لتدفقاتك المالية.
                        </p>
                      </div>
                      
                      {/* Operational Badges Strip */}
                      <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 px-3.5 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            الورديات المغلقة: <strong className="font-mono text-[13px] text-slate-900 dark:text-white">{(history || []).length}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-850 px-3.5 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 shrink-0">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            الوردية الحالية: <strong className="font-mono text-[13px] text-slate-900 dark:text-white">{state.date}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Mobile Condensed summary banner */}
                    <div className="sm:hidden bg-slate-900 text-white p-4 rounded-2xl shadow-md border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 text-xs">
                        <span className="font-bold text-slate-300">📱 ملخص المؤشرات الماليّة السريع</span>
                        <button
                          onClick={() => setShowMobileDetails(!showMobileDetails)}
                          className="text-brand-300 font-bold bg-brand-500/20 px-3 py-1 rounded-lg border border-brand-500/30 text-[11px] flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
                        >
                          <span>{showMobileDetails ? '▲ عرض مختصر' : '▼ عرض كافة الكروت والتفاصيل'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/50">
                          <span className="text-[10px] text-slate-400 font-bold block">الكاش الفعلي</span>
                          <span className="font-mono text-sm font-black text-emerald-400">{formatNum(currentSummary.actualCash)}</span>
                        </div>
                        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/50">
                          <span className="text-[10px] text-slate-400 font-bold block">العجز/الزيادة</span>
                          <span className={`font-mono text-sm font-black ${currentSummary.difference < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                            {currentSummary.difference > 0 ? `+${formatNum(currentSummary.difference)}` : formatNum(currentSummary.difference)}
                          </span>
                        </div>
                        <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/50">
                          <span className="text-[10px] text-slate-400 font-bold block">الصافي</span>
                          <span className="font-mono text-sm font-black text-blue-400">{formatNum(currentSummary.netSales)}</span>
                        </div>
                      </div>
                    </div>

                    {/* 2. Top-Tier Bento Grid: Core Financial Balance Rows */}
                    <div className={`${showMobileDetails ? 'grid' : 'hidden sm:grid'} grid-cols-1 md:grid-cols-4 gap-4`}>
                      
                      {/* 🟢 Card 1: رصيد اليوم الفعلي (العد بالصندوق) */}
                      <div className="bg-gradient-to-br from-white to-emerald-50/25 dark:from-slate-900 dark:to-emerald-950/20 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-all duration-300 relative group overflow-hidden">
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950 px-2.5 py-1 rounded-full">
                              💰 رصيد الخزينة الفعلي (صندوق)
                            </span>
                            <div className="pt-2">
                              <span className="text-3xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                                {formatNum(currentSummary.actualCash)}
                              </span>
                              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 mr-1.5">ر.س</span>
                            </div>
                          </div>
                          <div className="p-3 bg-emerald-500 text-white rounded-xl shadow-lg shadow-emerald-500/10 shrink-0">
                            <Wallet size={20} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-4 pt-3 flex justify-between items-center text-xs text-slate-450 dark:text-slate-500 font-bold">
                          <span>الرصيد الدفتري المتوقع:</span>
                          <span className="font-mono text-slate-800 dark:text-slate-300">{formatNum(currentSummary.expectedCash)} ر.س</span>
                        </div>
                      </div>

                      {/* 🟡/🔴 Card 2: نتيجة المطابقة (العجز أو الزيادة) */}
                      <div className={`rounded-2xl p-5 shadow-sm border flex flex-col justify-between hover:shadow-md transition-all duration-300 overflow-hidden relative ${
                        currentSummary.difference === 0 
                          ? 'bg-gradient-to-br from-white to-emerald-50/20 dark:from-slate-900 dark:to-emerald-950/10 border-slate-200 dark:border-slate-800' 
                          : currentSummary.difference > 0 
                          ? 'bg-gradient-to-br from-white to-emerald-50/25 dark:from-slate-900 dark:to-emerald-950/15 border-emerald-500/20' 
                          : `bg-gradient-to-br from-white to-rose-50/25 dark:from-slate-900 dark:to-rose-950/15 border-rose-500/30 ${
                              Math.abs(currentSummary.difference) > (state.maxVarianceThreshold || 50) ? 'animate-pulse ring-2 ring-rose-500/15' : ''
                            }`
                      }`}>
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${
                              currentSummary.difference === 0
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : currentSummary.difference > 0
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            }`}>
                              ⚠️ حالة مطابقة السيولة
                            </span>
                            <div className="pt-2">
                              <span className={`text-3xl font-black font-mono tracking-tight ${
                                currentSummary.difference === 0 
                                  ? 'text-emerald-600 dark:text-emerald-400' 
                                  : currentSummary.difference > 0 
                                  ? 'text-emerald-600 dark:text-emerald-400' 
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}>
                                {currentSummary.difference > 0 ? '+' : ''}{formatNum(currentSummary.difference)}
                              </span>
                              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 mr-1.5">ر.س</span>
                            </div>
                          </div>
                          <div className={`p-3 rounded-xl text-white shadow-lg shrink-0 ${
                            currentSummary.difference === 0 
                              ? 'bg-emerald-500 shadow-emerald-500/10' 
                              : currentSummary.difference > 0 
                              ? 'bg-emerald-500 shadow-emerald-500/10' 
                              : 'bg-rose-600 shadow-rose-600/10'
                          }`}>
                            <AlertCircle size={20} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-4 pt-3 flex justify-between items-center text-xs text-slate-450 dark:text-slate-500 font-bold">
                          <span>الوضعيّة الحالية:</span>
                          <span className={`font-black ${
                            currentSummary.difference === 0 
                              ? 'text-emerald-600 dark:text-emerald-400' 
                              : currentSummary.difference > 0 
                              ? 'text-emerald-600 dark:text-emerald-400' 
                              : 'text-rose-600 dark:text-rose-400'
                          }`}>
                            {currentSummary.difference === 0 ? '✓ الخزينة مطابقة' : currentSummary.difference > 0 ? '✓ زيادة نقدية' : '⚠ عجز نقدية'}
                          </span>
                        </div>
                      </div>

                      {/* 🔵 Card 3: صافي مبيعات اليوم */}
                      <div className="bg-gradient-to-br from-white to-indigo-50/25 dark:from-slate-900 dark:to-indigo-950/20 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-all duration-300 relative group overflow-hidden">
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-indigo-800 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950 px-2.5 py-1 rounded-full">
                              📈 صافي المبيعات اليومية
                            </span>
                            <div className="pt-2">
                              <span className="text-3xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight">
                                {formatNum(currentSummary.netSales)}
                              </span>
                              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 mr-1.5">ر.س</span>
                            </div>
                          </div>
                          <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-600/10 shrink-0">
                            <TrendingUp size={20} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-4 pt-3 flex justify-between items-center text-xs text-slate-450 dark:text-slate-500 font-bold">
                          <span>المرجوعات: <strong className="font-mono text-rose-500">{formatNum(currentSummary.totalReturns)}</strong></span>
                          <span>الكلية: <strong className="font-mono text-slate-700 dark:text-slate-300">{formatNum(currentSummary.totalSales)}</strong></span>
                        </div>
                      </div>

                      {/* 🔴 Card 4: إجمالي المصروفات */}
                      <div className="bg-gradient-to-br from-white to-rose-50/25 dark:from-slate-900 dark:to-rose-950/20 rounded-2xl p-5 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-all duration-300 relative group overflow-hidden">
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <span className="text-[11px] font-extrabold text-rose-800 dark:text-rose-300 bg-rose-100 dark:bg-rose-950 px-2.5 py-1 rounded-full">
                              💸 إجمالي المصروفات
                            </span>
                            <div className="pt-2">
                              <span className="text-3xl font-black text-rose-600 dark:text-rose-400 font-mono tracking-tight">
                                {formatNum(currentSummary.totalExpenses)}
                              </span>
                              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 mr-1.5">ر.س</span>
                            </div>
                          </div>
                          <div className="p-3 bg-rose-600 text-white rounded-xl shadow-lg shadow-rose-600/10 shrink-0">
                            <ArrowUpRight size={20} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-4 pt-3 flex justify-between items-center text-xs text-slate-450 dark:text-slate-500 font-bold">
                          <span>تشغيلية: <strong className="font-mono">{formatNum(currentSummary.generalExpensesTotal)}</strong></span>
                          <span>منفصلة: <strong className="font-mono">{formatNum(currentSummary.separatedExpensesTotal)}</strong></span>
                        </div>
                      </div>

                    </div>

                    {/* Zero Invoices Financial Auto-Explanation Banner */}
                    {currentSummary.totalInvoices === 0 && (currentSummary.expectedCash > 0 || Math.abs(currentSummary.difference) > 0) && (
                      <div className="bg-blue-50 dark:bg-blue-950/40 border-2 border-blue-200 dark:border-blue-800/60 p-4 rounded-2xl flex items-start gap-3 text-blue-900 dark:text-blue-200 shadow-sm">
                        <AlertCircle className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" size={24} />
                        <div className="text-xs space-y-1">
                          <div className="font-black text-sm flex items-center gap-1.5">
                            <span>💡 شرح وتفسير مالي آلي للنظام (0 فاتورة بيع مسجلة اليوم):</span>
                          </div>
                          <p className="leading-relaxed font-bold">
                            الفارق المالي أو العجز الحالي ({formatNum(currentSummary.difference)} ر.س) يرجع إلى وجود عهدة دفتريّة أو رصيد مرحل متوقع ({formatNum(currentSummary.expectedCash)} ر.س) في حين أن عدد الفواتير المسجلة اليوم هو <strong>(0 فاتورة)</strong>. هذا الفارق طبيعي تماماً قبل إدخال حركة الجرد الفعلي للنقدية أو بدء تسجيل مبيعات الوردية.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* 3. Second-Tier Bento Grid: Secondary Metrics Row */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      
                      {/* 🧾 عدد الفواتير */}
                      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-slate-400 dark:text-slate-500 text-xs font-bold">🧾 عدد الفواتير والعمليات</span>
                            <h4 className="text-2xl font-black text-slate-800 dark:text-white mt-1.5 font-mono">
                              {currentSummary.totalInvoices} <span className="text-xs font-normal text-slate-400">فاتورة</span>
                            </h4>
                          </div>
                          <div className="p-2.5 bg-slate-50 dark:bg-slate-850 text-slate-650 dark:text-slate-300 rounded-xl border border-slate-100 dark:border-slate-800">
                            <Receipt size={18} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-3 pt-2.5 flex justify-between items-center text-xs text-slate-450">
                          <span>متوسط قيمة الفاتورة المبيعية:</span>
                          <span className="font-mono text-slate-700 dark:text-slate-300 font-extrabold">
                            {currentSummary.totalInvoices > 0 ? formatNum(round2(currentSummary.netSales / currentSummary.totalInvoices)) : '0.00'} ر.س
                          </span>
                        </div>
                      </div>

                      {/* 💳 عمليات الشبكات */}
                      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-slate-400 dark:text-slate-500 text-xs font-bold">💳 مبيعات البطاقات والشبكة</span>
                            <h4 className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1.5 font-mono">
                              {formatNum(currentSummary.totalNetworks)} <span className="text-xs font-normal text-slate-400">ر.س</span>
                            </h4>
                          </div>
                          <div className="p-2.5 bg-slate-50 dark:bg-slate-850 text-slate-650 dark:text-slate-300 rounded-xl border border-slate-100 dark:border-slate-800">
                            <CreditCard size={18} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-3 pt-2.5 flex justify-between items-center text-xs text-slate-450">
                          <span>نسبة مبيعات الكروت للشبكة:</span>
                          <span className="font-mono text-slate-700 dark:text-slate-300 font-extrabold">
                            {currentSummary.netSales > 0 ? Math.round((currentSummary.totalNetworks / currentSummary.netSales) * 100) : 0}%
                          </span>
                        </div>
                      </div>

                      {/* 🪙 رصيد أول المدة */}
                      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4.5 shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-slate-400 dark:text-slate-500 text-xs font-bold">🪙 رصيد أول المدة المرحل</span>
                            <h4 className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1.5 font-mono">
                              {formatNum(state.previousBalance)} <span className="text-xs font-normal text-slate-400">ر.س</span>
                            </h4>
                          </div>
                          <div className="p-2.5 bg-slate-50 dark:bg-slate-850 text-slate-650 dark:text-slate-300 rounded-xl border border-slate-100 dark:border-slate-800">
                            <Coins size={18} />
                          </div>
                        </div>
                        <div className="border-t border-slate-100 dark:border-slate-850 mt-3 pt-2.5 flex justify-between items-center text-xs text-slate-450">
                          <span>الرصيد الافتتاحي المقيد لليوم:</span>
                          <span className="font-mono text-slate-700 dark:text-slate-300 font-extrabold">
                            {formatNum(state.previousBalance)} ر.س
                          </span>
                        </div>
                      </div>

                    </div>

                    {/* 2. Charts & Analytics Section */}
                    <DashboardCharts 
                      currentSummary={currentSummary} 
                      history={history} 
                      formatNum={formatNum} 
                    />

                    {/* Points of Sale & Cash Matching Section */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* POS List */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 flex flex-col">
                        <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-4 flex items-center gap-2">
                          <Activity size={18} className="text-brand-500" /> ملخص مبيعات نقاط البيع المفتوحة
                        </h4>
                        <div className="space-y-4 flex-1">
                          {(state.posData || []).length === 0 ? (
                            <p className="text-slate-400 text-center text-xs py-8">لا توجد نقاط بيع مسجلة لليوم الحالي.</p>
                          ) : (
                            (state.posData || []).map((pos) => {
                              const posNet = pos.sales - pos.returns;
                              const posShare = currentSummary.netSales > 0 ? Math.round((posNet / currentSummary.netSales) * 100) : 0;
                              return (
                                <div key={pos.id} className="border-b border-slate-100 dark:border-slate-800/50 pb-3 last:border-none last:pb-0">
                                  <div className="flex justify-between items-center mb-1">
                                    <span className="font-bold text-slate-700 dark:text-slate-300 text-[14px]">{pos.name || 'نقطة بيع غير مسماة'}</span>
                                    <span className="font-mono text-slate-900 dark:text-slate-100 text-[14px] font-bold">{formatNum(posNet)} ر.س</span>
                                  </div>
                                  <div className="flex justify-between items-center text-[11px] text-slate-400 mb-2">
                                    <span>المبيعات: {formatNum(pos.sales)} | المرتجعات: {formatNum(pos.returns)}</span>
                                    <span>النسبة: {posShare}%</span>
                                  </div>
                                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                    <div className="bg-brand-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, posShare)}%` }}></div>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* Cash matching info */}
                      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-5 flex flex-col justify-between">
                        <div>
                          <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-4 flex items-center gap-2">
                            <Sparkles size={18} className="text-brand-500" /> تحليل مطابقة السيولة النقدية (Cash Matching)
                          </h4>
                          <div className="space-y-4">
                            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-normal">
                                يقوم النظام باحتساب "الرصيد الفعلي" بناءً على النقد الفعلي الذي تم جره وتعديله بالأموال المعلقة، ومطابقته فورياً بالرصيد الدفتري المتوقع في الخزينة بعد إدخال كافة المقبوضات والمدفوعات والمصروفات.
                              </p>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4 text-center">
                              <div className="p-3 bg-slate-50 dark:bg-slate-800/20 rounded-xl border border-slate-100 dark:border-slate-800">
                                <span className="text-[11px] text-slate-400 block font-bold">النقد الفعلي الإجمالي</span>
                                <span className="font-mono text-lg font-black text-slate-800 dark:text-slate-200">{formatNum(currentSummary.physicalCash)} ر.س</span>
                              </div>
                              <div className="p-3 bg-slate-50 dark:bg-slate-800/20 rounded-xl border border-slate-100 dark:border-slate-800">
                                <span className="text-[11px] text-slate-400 block font-bold">رصيد أول المدة المرحل</span>
                                <span className="font-mono text-lg font-black text-slate-800 dark:text-slate-200">{formatNum(state.previousBalance)} ر.س</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 mt-4 text-center">
                          <button 
                            onClick={() => setActiveTab('cash')}
                            className="text-xs bg-brand-50 hover:bg-brand-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-brand-600 dark:text-brand-400 font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Wallet size={14} /> الانتقال لجرد الخزينة والعد الفعلي
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sales Tab */}
                { (activeTab === 'sales' || (isExporting && exportMode === 'detailed')) && (<div className="print:block mb-6">
                <div className="bg-white dark:bg-slate-900 print:bg-white rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/60 overflow-hidden mb-6 flex flex-col">
                  <div className="bg-transparent text-slate-800 dark:text-slate-200 px-5 flex items-center gap-2 font-semibold text-[15px] pt-4 pb-2">
                    <Receipt size={20} /> مبيعات نقاط البيع
                  </div>
                  <datalist id="list-posData">
                    {(state.savedNames?.posData || []).map(name => <option key={name} value={name} />)}
                  </datalist>
                  <div className="p-4 overflow-x-auto">
                    <table className="w-full text-[15px] text-right border-collapse border border-slate-200 dark:border-slate-700/80">
                      <thead>
                        <tr className="text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                          <th className="py-3 px-3 font-bold border border-slate-200 dark:border-slate-700/80 w-[22%] min-w-[160px]">نقطة البيع</th>
                          <th className="py-3 px-3 font-bold border border-slate-200 dark:border-slate-700/80 w-[15%]">إجمالي المبيعات</th>
                          <th className="py-3 px-3 font-bold border border-slate-200 dark:border-slate-700/80 w-[15%]">المرتجعات</th>
                          <th className="py-3 px-3 font-bold border border-slate-200 dark:border-slate-700/80 w-[16%]">صافي المبيعات</th>
                          <th className="py-3 px-3 font-bold border border-slate-200 dark:border-slate-700/80 w-[16%]">الشبكات (تخصم)</th>
                          <th className="py-3 px-3 font-bold border border-slate-200 dark:border-slate-700/80 w-[16%]">الكاش الفعلي</th>
                          <th className="py-3 px-3 font-bold text-center border border-slate-200 dark:border-slate-700/80 w-[10%] print:hidden">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(state.posData || []).map((pos, index) => {
                          const net = pos.sales - pos.returns;
                          const posNetworksTotal = sumNetworks(pos.networks);
                          return (
                            <tr key={pos.id} className="border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50/40 dark:hover:bg-slate-800/20 transition-all relative group">
                              <td className="py-2.5 px-2.5 border border-slate-200 dark:border-slate-800/80 min-w-[160px]">
                                <EditableTextInput 
                                  id={`input-posData-name-${pos.id}`}
                                  value={pos.name} 
                                  list="list-posData"
                                  onSave={(val: string) => {
                                    const newData = [...state.posData];
                                    newData[index].name = val;
                                    updateField('posData', newData);
                                  }} 
                                  onBlur={(e: any) => addSavedName('posData', e.target.value)}
                                  className="w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-brand-500 dark:focus:border-brand-500 transition-all rounded-[4px] px-3 py-1.5 font-medium"
                                />
                              </td>
                              <td className="py-2.5 px-2.5 border border-slate-200 dark:border-slate-800/80">
                                <Input 
                                  id={`input-posData-sales-${pos.id}`}
                                  type="number" 
                                  value={pos.sales !== undefined ? round2(pos.sales) : ''} 
                                  onChange={(e: any) => {
                                    const newData = [...state.posData];
                                    newData[index].sales = Number(e.target.value);
                                    updateField('posData', newData);
                                  }} 
                                  dir="ltr" 
                                  className="text-left w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-brand-500 dark:focus:border-brand-500 transition-all rounded-[4px] px-3 py-1.5" 
                                />
                              </td>
                              <td className="py-2.5 px-2.5 border border-slate-200 dark:border-slate-800/80">
                                <Input 
                                  id={`input-posData-returns-${pos.id}`}
                                  type="number" 
                                  value={pos.returns !== undefined ? round2(pos.returns) : ''} 
                                  onChange={(e: any) => {
                                    const newData = [...state.posData];
                                    newData[index].returns = Number(e.target.value);
                                    updateField('posData', newData);
                                  }} 
                                  dir="ltr" 
                                  className="text-left text-rose-600 w-full bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-brand-500 dark:focus:border-brand-500 transition-all rounded-[4px] px-3 py-1.5" 
                                />
                              </td>
                              <td className="py-2.5 px-3 border border-slate-200 dark:border-slate-800 text-left font-bold text-[#2b7d2b] text-brand-success" dir="ltr">{formatNum(net)}</td>
                              <td className="py-2.5 px-2.5 border border-slate-200 dark:border-slate-800/80">
                                <button 
                                  onClick={() => setActiveNetworkPosId(pos.id)}
                                  className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-[4px] px-3 py-1.5 text-left hover:bg-amber-50 hover:border-amber-300 dark:hover:bg-amber-950/20 dark:hover:border-amber-900 transition-colors text-amber-700 dark:text-amber-400 font-semibold flex justify-between items-center"
                                  dir="ltr"
                                >
                                  <span>{formatNum(posNetworksTotal)}</span>
                                  <span className="text-xs bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 px-1.5 py-0.5 rounded-[4px]">
                                    {pos.networks.length} مبالغ
                                  </span>
                                </button>
                              </td>
                              <td className="py-2.5 px-2.5 border border-slate-200 dark:border-slate-800/80">
                                <Input 
                                  id={`input-posData-physicalCash-${pos.id}`}
                                  type="number" 
                                  value={pos.physicalCash !== undefined ? round2(pos.physicalCash) : ''} 
                                  placeholder="" 
                                  onChange={(e: any) => {
                                    const newData = [...state.posData];
                                    newData[index].physicalCash = e.target.value === '' ? undefined : Number(e.target.value);
                                    updateField('posData', newData);
                                  }} 
                                  dir="ltr" 
                                  className="text-left font-bold text-slate-800 dark:text-slate-200 pointer-events-auto bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:border-brand-500 dark:focus:border-brand-500 transition-all rounded-[4px] font-mono text-lg tracking-tight px-3 py-1.5" 
                                />
                              </td>
                              <td className="py-2.5 px-2.5 border border-slate-200 dark:border-slate-800/80 flex justify-center items-center gap-1.5 print:hidden">
                                <button 
                                  onClick={() => {
                                    const newData = [...state.posData];
                                    newData[index].isPinned = !newData[index].isPinned;
                                    updateField('posData', newData);
                                  }} 
                                  title="تثبيت النقطة لليوم التالي"
                                  className={`p-2 rounded-[4px] transition-all ${pos.isPinned ? 'text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                                >
                                  <Pin size={18} className={pos.isPinned ? "fill-current text-indigo-600" : ""} />
                                </button>
                                <button 
                                  onClick={() => updateField('posData', state.posData.filter(p => p.id !== pos.id))} 
                                  className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 p-2 rounded-[4px] transition-all" title="إزالة النقطة"
                                >
                                  <Trash2 size={18} />
                                </button>
                                <div className="flex bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 rounded-[4px] overflow-hidden border border-slate-200 dark:border-slate-700 shadow-sm">
                                  <button onClick={() => handlePrintPos(pos.id, 'a4')} className="hover:bg-slate-200 dark:hover:bg-slate-700 dark:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-200 font-bold p-1.5 px-2 text-xs transition-colors border-l border-slate-200 dark:border-slate-700" title="طباعة A4">A4</button>
                                  <button onClick={() => handlePrintPos(pos.id, 'thermal')} className="hover:bg-slate-200 dark:hover:bg-slate-700 dark:bg-slate-700 hover:text-slate-800 dark:hover:text-slate-200 font-bold p-1.5 px-2 text-[11px] transition-colors flex items-center" title="طباعة إيصال حراري">إيصال</button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 font-bold text-slate-800 dark:text-slate-200 border-t border-slate-200 dark:border-slate-700">
                          <td className="py-3 px-3 border border-slate-200 dark:border-slate-700">الإجمالي</td>
                          <td className="py-3 px-3 text-left border border-slate-200 dark:border-slate-700" dir="ltr">{formatNum(currentSummary.totalSales)}</td>
                          <td className="py-3 px-3 text-left border border-slate-200 dark:border-slate-700 text-rose-600" dir="ltr">{formatNum(currentSummary.totalReturns)}</td>
                          <td className="py-3 px-3 text-left border border-slate-200 dark:border-slate-700 text-[#2b7d2b] text-brand-success" dir="ltr">{formatNum(currentSummary.netSales)}</td>
                          <td className="py-3 px-3 text-left border border-slate-200 dark:border-slate-700 text-amber-600" dir="ltr">{formatNum(currentSummary.totalNetworks)}</td>
                          <td className="py-3 px-3 text-left border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white tracking-tight" dir="ltr">{formatNum(state.posData.reduce((acc, p) => acc + (p.physicalCash || 0), 0))}</td>
                          <td className="border border-slate-200 dark:border-slate-700 print:hidden"></td>
                        </tr>
                      </tfoot>
                    </table>
                    <button onClick={addPOSRow} className="mt-4 flex items-center gap-2 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800/80 text-[14px] font-medium px-4 py-2 rounded-[4px] transition-all active:scale-95 shadow-sm hover:border-slate-300 dark:hover:border-slate-600">
                      <Plus size={16} /> إضافة نقطة بيع جديدة <kbd className="mr-2 px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-400 select-none">F9</kbd>
                    </button>
                  </div>
                </div>
                {renderTable('مردود مصروف (يضاف للخزينة)', 'expenseRefunds', Undo2, '')}
              </div>
              )}

              {/* Payments Tab */}
              { (activeTab === 'payments' || (isExporting && exportMode === 'detailed')) && (<div className="print:block mb-6">
                {renderTable('تحويلات العملاء (شبكة/بنكي تخصم من الخزينة)', 'customerTransfers', CreditCard, '')}
                {renderTable('سداد شركات وموردين', 'companyPayments', ArrowUpRight, '')}
                {/* Expenses table with showInSummary toggle */}
                {renderTable('مصروفات متنوعة (رواتب، نثريات...)', 'expenses', ArrowUpRight, '', false, true)}
                {renderTable('إيداعات بنكية', 'cashDeposits', Wallet, '')}
              </div>
              )}

              {/* Pending Funds Tab */}
              { (activeTab === 'pending' || (isExporting && exportMode === 'detailed')) && (<div className="print:block mb-6">
                {!isExporting && (
                  <div className="flex flex-col sm:flex-row justify-between mb-6 gap-4">
                    <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-[4px] text-[15px] flex gap-3 items-start flex-1">
                      <AlertCircle className="shrink-0 mt-0.5" size={18} />
                      <p>
                        <strong>الأموال المعلقة:</strong> تُرحل بالكامل لليوم التالي حتى يتم تسويتها. <br/>
                        - لإضافة أكثر من مبلغ لنفس الشخص/الشركة، اضغط "إضافة بند" واكتب نفس الاسم.<br/>
                        - عند السداد، اضغط على <strong>علامة الصح الخضراء</strong> لتسوية المبلغ ونقله إلى <strong>الأرشيف</strong>.
                      </p>
                    </div>
                    <button onClick={handlePrintPending} className="flex h-fit items-center gap-2 bg-amber-600 text-white px-5 py-3 rounded-[4px] hover:bg-amber-700 transition-colors font-bold shadow-sm whitespace-nowrap">
                      <Download size={20} /> تصدير السجل كـ PDF
                    </button>
                  </div>
                )}
                {renderTable('أموال معلقة لنا (تُحسب ككاش بالخزينة)', 'pendingFundsOwedToUs', ArrowDownRight, '', true)}
                {renderTable('أموال معلقة علينا (تُخصم من الخزينة)', 'pendingFundsOwedByUs', ArrowUpRight, '', true)}
              </div>
              )}

              {/* Cash Count & Cash Manager Tab */}
              { (activeTab === 'cash' || (isExporting && exportMode === 'detailed')) && (
                <div className="print:block mb-6 flex flex-col gap-6">

                  {/* Header & Action Toolbar */}
                  <div className="bg-slate-900 text-white p-6 rounded-xl shadow-md border border-slate-800 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="bg-indigo-500/20 text-indigo-400 p-2.5 rounded-lg">
                          <Wallet size={24} />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold">إدارة النقدية والجرد الفعلي</h2>
                          <p className="text-xs text-slate-400 mt-0.5">مطابقة عجز وفائض الخزينة، حاسبة الفئات الآلية، وتوثيق محاضر تسليم الورديات</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                      <button
                        onClick={() => handlePrintCashAudit('a4')}
                        className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-4 py-2.5 rounded-lg transition-all shadow-sm active:scale-95"
                      >
                        <Printer size={15} /> طباعة محضر الجرد (A4)
                      </button>
                      <button
                        onClick={() => handlePrintCashAudit('thermal')}
                        className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-lg transition-all border border-slate-700 active:scale-95"
                      >
                        <Printer size={15} /> إيصال حراري
                      </button>
                      <button
                        onClick={() => {
                          setState(prev => ({ ...prev, cashDenominations: { ...defaultDenominations } }));
                          showToast("تم إعادة ضبط وتفريغ حاسبة الفئات النقدية", "success");
                        }}
                        className="flex items-center justify-center gap-1.5 bg-slate-800/80 hover:bg-slate-800 text-rose-400 text-xs font-bold px-3.5 py-2.5 rounded-lg transition-all border border-slate-700 hover:text-rose-300 active:scale-95"
                        title="تفريغ حاسبة الفئات النقدية"
                      >
                        <RotateCcw size={14} /> تفريغ الفئات
                      </button>
                    </div>
                  </div>

                  {/* 4 Audit Stat Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* 1. Expected Cash */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">الرصيد الدفتري المتوقع</div>
                        <div className="text-2xl font-black text-slate-800 dark:text-slate-100 font-mono tracking-tight" dir="ltr">{formatNum(currentSummary.expectedCash)}</div>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-1.5">الرصيد المحسوب من الوارد والمنصرف</div>
                    </div>

                    {/* 2. Actual Physical Cash */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-indigo-100 dark:border-indigo-950/40 shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">إجمالي الكاش المجلود الفعلي</div>
                        <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight" dir="ltr">{formatNum(currentSummary.physicalCash)}</div>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-1.5">الفئات: {formatNum(currentSummary.physicalDenominations)} + الرزم</div>
                    </div>

                    {/* 3. Net Pending */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-1">صافي الأموال المعلقة</div>
                        <div className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight" dir="ltr">{formatNum(currentSummary.totalPendingOwedToUs - currentSummary.totalPendingOwedByUs)}</div>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-2 border-t border-slate-100 dark:border-slate-800/80 pt-1.5 flex justify-between">
                        <span>لنا: {formatNum(currentSummary.totalPendingOwedToUs)}</span>
                        <span>علينا: {formatNum(currentSummary.totalPendingOwedByUs)}</span>
                      </div>
                    </div>

                    {/* 4. Variance Status */}
                    <div className={`p-5 rounded-xl border shadow-xs flex flex-col justify-between ${
                      currentSummary.difference === 0 
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-300' 
                        : currentSummary.difference > 0 
                          ? 'bg-blue-50/70 dark:bg-blue-950/20 border-blue-200 dark:border-blue-900 text-blue-900 dark:text-blue-300' 
                          : 'bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-300'
                    }`}>
                      <div>
                        <div className="text-xs font-bold mb-1 opacity-80">نتيجة مطابقة الخزينة</div>
                        <div className="text-2xl font-black font-mono tracking-tight flex items-center justify-between" dir="ltr">
                          <span>{currentSummary.difference > 0 ? '+' : ''}{formatNum(currentSummary.difference)}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-white/90 dark:bg-black/40 shadow-2xs">
                            {currentSummary.difference === 0 ? '🟢 مطابقة' : currentSummary.difference > 0 ? '🔵 زيادة' : '⚠️ عجز'}
                          </span>
                        </div>
                      </div>
                      <div className="text-[11px] opacity-85 mt-2 border-t border-current/10 pt-1.5">
                        {currentSummary.difference === 0 ? 'الرصيد الفعلي يطابق الدفتري تماماً' : currentSummary.difference > 0 ? 'يوجد مبلغ زائد في الخزينة' : 'يرجى مراجعة المصروفات والمبيعات'}
                      </div>
                    </div>
                  </div>

                  {/* 2 Column Bento Layout for Better Formatting */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                    {/* Right Column: Cash Denominations (7 Columns) */}
                    <div className="lg:col-span-7 flex flex-col gap-6">
                      
                      {/* Cash Denominations Calculator */}
                      <div className="bg-white dark:bg-slate-900 print:bg-white rounded-xl shadow-xs border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
                        <div className="bg-slate-50 dark:bg-slate-800/80 px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between font-bold text-[15px]">
                          <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                            <Coins size={20} className="text-indigo-600" />
                            <span>جرد وتفنيد الفئات النقدية (Bills Calculator)</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-500 font-semibold hidden sm:inline">إجمالي الفئات:</span>
                            <div className="bg-indigo-600 text-white font-mono px-3 py-1 rounded-lg text-sm font-bold shadow-xs" dir="ltr">
                              {formatNum(currentSummary.physicalDenominations)} ر.س
                            </div>
                          </div>
                        </div>

                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {['500', '200', '100', '50', '20', '10', '5', '1'].map(denom => {
                            const count = Number(state.cashDenominations[denom] || 0);
                            const subtotal = Number(denom) * count;
                            const pct = currentSummary.physicalDenominations > 0 ? (subtotal / currentSummary.physicalDenominations) * 100 : 0;

                            return (
                              <div key={denom} className="flex flex-col p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/80 dark:border-slate-700/60 hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-all gap-3">
                                
                                {/* Top Line: Denom & Subtotal */}
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-400">فئة</span>
                                    <span className="text-lg font-black text-slate-800 dark:text-slate-100">{denom}</span>
                                    <span className="text-[10px] font-bold text-slate-400 bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">ر.س</span>
                                  </div>
                                  <div className="text-left font-black text-indigo-600 dark:text-indigo-400 font-mono text-base" dir="ltr">
                                    {formatNum(subtotal)}
                                  </div>
                                </div>

                                {/* Count Input */}
                                <div className="relative">
                                  <Input 
                                    type="number" 
                                    value={state.cashDenominations[denom] || ''} 
                                    placeholder="0"
                                    onChange={(e: any) => {
                                      const val = Math.max(0, Number(e.target.value) || 0);
                                      setState(prev => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: val } }));
                                    }} 
                                    className="text-center font-bold text-lg h-11 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500" 
                                  />
                                </div>

                                {/* Fast Adjustment Row */}
                                <div className="flex flex-col gap-2">
                                  <div className="flex items-center justify-between gap-1">
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {[-1, 1, 5, 10, 50].map((step) => (
                                        <button
                                          key={step}
                                          type="button"
                                          onClick={() => {
                                            const cur = Number(state.cashDenominations[denom] || 0);
                                            const next = Math.max(0, cur + step);
                                            setState(prev => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: next } }));
                                          }}
                                          className="px-2 py-1 text-[11px] font-bold rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/30 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                                        >
                                          {step > 0 ? `+${step}` : step}
                                        </button>
                                      ))}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setState(prev => ({ ...prev, cashDenominations: { ...prev.cashDenominations, [denom]: 0 } }))}
                                      className="px-2 py-1 text-[11px] font-bold rounded bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors cursor-pointer"
                                    >
                                      تصفير
                                    </button>
                                  </div>

                                  {/* Visual Weight Bar */}
                                  <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden mt-1">
                                    <div className="bg-indigo-500 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }} />
                                  </div>
                                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono">
                                    <span>النسبة بالدرج</span>
                                    <span>{pct.toFixed(0)}%</span>
                                  </div>
                                </div>

                              </div>
                            );
                          })}
                        </div>
                      </div>

                    </div>

                    {/* Left Column: Shift details, Custom Cash, Expenses (5 Columns) */}
                    <div className="lg:col-span-5 flex flex-col gap-6">

                      {/* Shift & Handover Info Section */}
                      <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
                        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-4 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2">
                          <UserCheck size={18} className="text-indigo-600" />
                          <span>بيانات الوردية وتوثيق محضر التسليم</span>
                        </h3>
                        <div className="flex flex-col gap-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-slate-500 mb-1">اسم / رقم الوردية</label>
                              <input
                                type="text"
                                value={shiftInfo.shiftName}
                                onChange={(e) => setShiftInfo(prev => ({ ...prev, shiftName: e.target.value }))}
                                placeholder="مثال: الوردية الصباحية"
                                className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-bold text-slate-500 mb-1">أمين الخزينة المسلّم</label>
                              <input
                                type="text"
                                value={shiftInfo.cashierName}
                                onChange={(e) => setShiftInfo(prev => ({ ...prev, cashierName: e.target.value }))}
                                placeholder="اسم الموظف المسلّم"
                                className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1">المستلّم / المشرف</label>
                            <input
                              type="text"
                              value={shiftInfo.receiverName}
                              onChange={(e) => setShiftInfo(prev => ({ ...prev, receiverName: e.target.value }))}
                              placeholder="اسم المستلم أو المشرف المسؤول"
                              className="w-full text-xs font-bold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-500 mb-1">تفسير العجز / الفائض وملاحظات الجرد</label>
                            <textarea
                              rows={3}
                              value={shiftInfo.varianceNotes}
                              onChange={(e) => setShiftInfo(prev => ({ ...prev, varianceNotes: e.target.value }))}
                              placeholder="اكتب أي ملاحظات خاصة بالجرد الفعلي أو دواع الفوارق..."
                              className="w-full text-xs font-semibold p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all outline-none resize-none"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Custom Cash Bundles */}
                      <div className="bg-white dark:bg-slate-900 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xs">
                        {renderTable('مبالغ نقدية مجمعة (رزم / عُهَد معدودة مسبقاً)', 'customCashAmounts', Layers, '')}
                      </div>

                      {/* Expenses Breakdown Visualizer */}
                      {(state.expenses || []).length > 0 && (
                        <div className="bg-white dark:bg-slate-900 rounded-xl p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
                          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-3 flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                            <TrendingUp size={18} className="text-rose-500" />
                            <span>توزيع المصروفات والعهدة النثرية</span>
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
                                <div key={category} className="bg-slate-50 dark:bg-slate-800/30 p-3 rounded-lg border border-slate-200/80 dark:border-slate-800">
                                  <div className="flex justify-between items-center text-xs font-bold mb-1.5">
                                    <span className="text-slate-700 dark:text-slate-300">{category}</span>
                                    <span className="text-rose-600 dark:text-rose-400 font-mono" dir="ltr">{formatNum(amount)} ر.س</span>
                                  </div>
                                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                                    <div className="bg-rose-500 h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, pct)}%` }} />
                                  </div>
                                  <div className="flex justify-between text-[10px] text-slate-400 font-mono mt-1" dir="ltr">
                                    <span>{pct.toFixed(1)}% من المصاريف</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    </div>

                  </div>

                </div>
              )}

              {/* History Tab */}
              { (activeTab === 'history' && !isExporting) && (<div className="print:hidden">
                <div className="bg-white dark:bg-slate-900 print:bg-white rounded-[4px] shadow-sm border border-slate-200 dark:border-slate-700/60 overflow-hidden mb-6 flex flex-col">
                  <div className="bg-transparent text-slate-800 dark:text-slate-200 p-4 flex items-center gap-2 font-bold border-b border-slate-100 dark:border-slate-800">
                    <CalendarDays size={20} /> سجل الأيام السابقة
                  </div>
                  <div className="p-4 overflow-x-auto">
                    <table className="w-full text-[15px] text-right">
                      <thead>
                        <tr className="text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                          <th className="pb-3 font-medium">التاريخ</th>
                          <th className="pb-3 font-medium">الوارد</th>
                          <th className="pb-3 font-medium">المنصرف</th>
                          <th className="pb-3 font-medium">الرصيد الفعلي</th>
                          <th className="pb-3 font-medium">العجز/الزيادة</th>
                          <th className="pb-3 font-medium">إجراء</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map(snap => (
                          <tr key={snap.id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50">
                            <td className="py-3 font-bold">{snap.state.date}</td>
                            <td className="py-3 text-[#2b7d2b] text-brand-success" dir="ltr">{formatNum(snap.summary.totalCashIn)}</td>
                            <td className="py-3 text-rose-600" dir="ltr">{formatNum(snap.summary.totalCashOut)}</td>
                            <td className="py-3 font-bold" dir="ltr">{formatNum(snap.summary.actualCash)}</td>
                            <td className="py-3" dir="ltr">
                              <span className={`px-2 py-1 rounded-md text-xs font-bold ${snap.summary.difference === 0 ? 'bg-emerald-100 text-emerald-700' : snap.summary.difference > 0 ? 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold' : 'bg-rose-100 text-rose-700'}`}>
                                {formatNum(snap.summary.difference)}
                              </span>
                            </td>
                            <td className="py-3">
                              <div className="flex items-center gap-2">
                                <button onClick={() => setViewSnapshot(snap)} className="text-slate-900 dark:text-white tracking-tight hover:text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 px-3 py-1.5 rounded-[4px] transition-colors text-xs font-bold flex items-center gap-1">
                                  <Eye size={14} /> التفاصيل
                                </button>
                                <button onClick={() => handlePrintHistory(snap)} className="text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-[4px] transition-colors text-xs font-bold flex items-center gap-1">
                                  <Printer size={14} /> طباعة
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {history.length === 0 && (
                          <tr>
                            <td colSpan={6}>
                              <div className="flex flex-col items-center justify-center py-12 text-slate-400 bg-slate-50 dark:bg-slate-800/50/50 rounded-[4px] my-4 border border-dashed border-slate-200 dark:border-slate-700">
                                <CalendarDays size={48} className="opacity-20 mb-3" />
                                <p className="font-bold text-lg text-slate-500 dark:text-slate-400">سجل الأيام السابقة فارغ</p>
                                <p className="text-[15px] text-slate-400 mt-1">اضغط على "يوم جديد" للبدء بحفظ التقفيلات اليومية</p>
                              </div>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
)}

                            {/* Reports & Financial Ledger Tab */}
              { (activeTab === 'ledger' && !isExporting) && (() => {
                const { filteredLedger, filteredIn, filteredOut, filteredNeutral } = getFilteredLedger();
                const tbData = generateTrialBalance();
                const totalDebit = tbData.reduce((sum, e) => sum + e.debit, 0);
                const totalCredit = tbData.reduce((sum, e) => sum + e.credit, 0);
                const totalBal = totalDebit - totalCredit;
                const pl = generateProfitAndLoss();
                const flows = generateCashFlowTimeline();

                // Compute safety margin and analytics indicators
                const revenueToCostRatio = pl.totalRevenues > 0 ? (pl.totalExpenses / pl.totalRevenues) * 100 : 0;
                const profitMargin = pl.totalRevenues > 0 ? (pl.netProfit / pl.totalRevenues) * 100 : 0;

                // Category distribution for expenses
                const expenseChartData = tbData
                  .filter(item => item.credit > 0 && item.category !== 'مبيعات')
                  .map(item => ({
                    name: item.category,
                    value: item.credit
                  }));

                return (
                  <div className="print:hidden w-full">
                    
                    {/* Unified Reports Header */}
                    <div className="bg-gradient-to-l from-indigo-900 via-slate-800 to-slate-900 text-white rounded-[1rem] p-6 mb-6 shadow-md relative overflow-hidden">
                      <div className="absolute top-0 left-0 bg-indigo-500/10 w-64 h-64 rounded-full blur-[100px] -translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
                      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <h2 className="text-2xl font-black mb-1.5 flex items-center gap-2">
                            <BarChart3 size={28} className="text-indigo-400" />
                            مركز التقارير الحسابية والقوائم المالية الشاملة
                          </h2>
                          <p className="text-slate-300 text-[14px]">استخراج موازين المراجعة، دفاتر الأستاذ، قوائم الأرباح والخسائر، ومطابقة أرصدة الفروع وتحليل السيولة والتدفقات النقدية.</p>
                        </div>
                        <div className="flex flex-wrap gap-2 shrink-0">
                          <button 
                            onClick={() => {
                              if (reportSubTab === 'ledger') handlePrintFilteredLedger();
                              if (reportSubTab === 'trial') handlePrintTrialBalance();
                              if (reportSubTab === 'pl') handlePrintPL();
                              if (reportSubTab === 'cashflow') handlePrintCashFlow();
                              if (reportSubTab === 'visuals') window.print();
                            }}
                            className="flex items-center gap-2 bg-indigo-650 hover:bg-indigo-700 px-4 py-2.5 border-none rounded-[6px] text-sm text-white font-bold cursor-pointer transition-colors shadow-sm animate-pulse-once"
                          >
                            <Printer size={16} />
                            طباعة التقرير الحالي
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* General Filters Box */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-[1rem] shadow-sm border border-slate-200 dark:border-slate-800 mb-6">
                      <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.55">
                        <Search size={14} className="text-indigo-500" />
                        تصفية ومطابقة الحسابات العامة (تسري على جميع الأقسام والتقارير):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                        <div>
                          <label className="block text-[13px] font-bold text-slate-500 dark:text-slate-400 mb-2">من تاريخ</label>
                          <Input type="date" value={ledgerFilter.startDate} onChange={(e: any) => setLedgerFilter(p => ({...p, startDate: e.target.value}))} dir="ltr" />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-slate-500 dark:text-slate-400 mb-2">إلى تاريخ</label>
                          <Input type="date" value={ledgerFilter.endDate} onChange={(e: any) => setLedgerFilter(p => ({...p, endDate: e.target.value}))} dir="ltr" />
                        </div>
                        <div>
                          <label className="block text-[13px] font-bold text-slate-500 dark:text-slate-400 mb-2">القسم / التصنيف</label>
                          <select 
                            value={ledgerFilter.category} 
                            onChange={e => setLedgerFilter(p => ({...p, category: e.target.value}))}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-[6px] px-3 py-2 outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-800 dark:text-slate-100"
                          >
                            <option value="all">جميع الحسابات / الأقسام</option>
                            {Array.from(new Set(generateLedgerEntries().map(e => e.category))).map(cat => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex gap-2">
                          <div className="flex-1">
                            <label className="block text-[13px] font-bold text-slate-500 dark:text-slate-400 mb-2">بحث بالبند / الاسم</label>
                            <Input type="text" value={ledgerFilter.search} onChange={(e: any) => setLedgerFilter(p => ({...p, search: e.target.value}))} placeholder="اكتب للبحث..." />
                          </div>
                          <button 
                            onClick={() => setLedgerFilter({startDate: '', endDate: '', category: 'all', search: ''})} 
                            className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-650 dark:text-slate-450 px-3.5 py-2.5 rounded-[6px] border-none font-bold transition-all shrink-0 h-[38px] flex items-center justify-center cursor-pointer"
                            title="إعادة ضبط الفلاتر"
                          >
                            مسح
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Sub-tabs menu bar */}
                    <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-850 rounded-[10px] mb-6 shadow-inner border border-slate-200/60 dark:border-slate-850">
                      <button 
                        onClick={() => setReportSubTab('ledger')}
                        className={`flex-1 min-w-[124px] flex items-center justify-center gap-2 px-3 py-3 border-none rounded-[8px] text-xs md:text-sm font-bold cursor-pointer transition-all ${reportSubTab === 'ledger' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-md transform scale-[1.01]' : 'bg-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 hover:bg-white/40'}`}
                      >
                        <BookOpen size={16} />
                        دفتر الأستاذ العام
                      </button>
                      <button 
                        onClick={() => setReportSubTab('trial')}
                        className={`flex-1 min-w-[124px] flex items-center justify-center gap-2 px-3 py-3 border-none rounded-[8px] text-xs md:text-sm font-bold cursor-pointer transition-all ${reportSubTab === 'trial' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-md transform scale-[1.01]' : 'bg-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 hover:bg-white/40'}`}
                      >
                        <Layers size={16} />
                        ميزان المراجعة الحسابي
                      </button>
                      <button 
                        onClick={() => setReportSubTab('pl')}
                        className={`flex-1 min-w-[124px] flex items-center justify-center gap-2 px-3 py-3 border-none rounded-[8px] text-xs md:text-sm font-bold cursor-pointer transition-all ${reportSubTab === 'pl' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-md transform scale-[1.01]' : 'bg-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 hover:bg-white/40'}`}
                      >
                        <TrendingUp size={16} />
                        الأرباح والخسائر
                      </button>
                      <button 
                        onClick={() => setReportSubTab('cashflow')}
                        className={`flex-1 min-w-[124px] flex items-center justify-center gap-2 px-3 py-3 border-none rounded-[8px] text-xs md:text-sm font-bold cursor-pointer transition-all ${reportSubTab === 'cashflow' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-md transform scale-[1.01]' : 'bg-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 hover:bg-white/40'}`}
                      >
                        <Activity size={16} />
                        جدول التدفق النقدى
                      </button>
                      <button 
                        onClick={() => setReportSubTab('visuals')}
                        className={`flex-1 min-w-[124px] flex items-center justify-center gap-2 px-3 py-3 border-none rounded-[8px] text-xs md:text-sm font-bold cursor-pointer transition-all ${reportSubTab === 'visuals' ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-md transform scale-[1.01]' : 'bg-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 hover:bg-white/40'}`}
                      >
                        <BarChart3 size={16} />
                        مؤشرات ورسوم بيانية
                      </button>
                    </div>

                    {/* SUB-TAB 1: DYNAMIC GENERAL LEDGER */}
                    {reportSubTab === 'ledger' && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[12px] p-4 flex items-center justify-between shadow-sm">
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">إجمالي المقبوضات (مدين)</p>
                              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 font-mono" dir="ltr">{formatNum(filteredIn)}</p>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                              <ArrowDownRight size={20} />
                            </div>
                          </div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[12px] p-4 flex items-center justify-between shadow-sm">
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">إجمالي المصروفات (دائن)</p>
                              <p className="text-xl font-bold text-rose-600 dark:text-rose-400 font-mono" dir="ltr">{formatNum(filteredOut)}</p>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center text-rose-600 dark:text-rose-400">
                              <ArrowUpRight size={20} />
                            </div>
                          </div>
                          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[12px] p-4 flex items-center justify-between shadow-sm">
                            <div>
                              <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold mb-1">الحركات المعلقة مؤقتاً</p>
                              <p className="text-xl font-bold text-amber-600 dark:text-amber-400 font-mono" dir="ltr">{formatNum(filteredNeutral)}</p>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-600 dark:text-amber-400">
                              <AlertCircle size={20} />
                            </div>
                          </div>
                          <div className="bg-indigo-900 text-white border border-indigo-750 rounded-[12px] p-4 flex items-center justify-between shadow-sm">
                            <div>
                              <p className="text-indigo-200 text-xs font-semibold mb-1">صافي رصيد دفتر الأستاذ</p>
                              <p className="text-xl font-extrabold text-white font-mono" dir="ltr">{formatNum(filteredIn - filteredOut)}</p>
                            </div>
                            <div className="w-10 h-10 rounded-full bg-indigo-850 flex items-center justify-center text-indigo-400 border border-indigo-500/25">
                              <CheckCircle2 size={20} />
                            </div>
                          </div>
                        </div>

                        {/* Ledger Data Table */}
                        <div className="bg-white dark:bg-slate-900 rounded-[1rem] shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden mb-6">
                          <div className="bg-slate-800 text-white p-4 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-slate-700">
                            <div className="flex items-center gap-2 font-black text-[15px]">
                              <BookOpen size={20} className="text-indigo-400" /> 
                              كشف قيود الموازنة والتصفية لدفتر الأستاذ (العمليات: {filteredLedger.length})
                            </div>
                            <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto font-normal">
                              <div className="flex flex-wrap items-center gap-2 bg-slate-700/50 p-2 rounded-[6px] border border-slate-600 text-xs text-slate-300">
                                <span className="text-slate-400 font-bold ml-1">عرض بالطباعة:</span>
                                <label className="flex items-center gap-1 cursor-pointer hover:text-white"><input type="checkbox" checked={ledgerPrintCols.date} onChange={e => setLedgerPrintCols({...ledgerPrintCols, date: e.target.checked})} className="accent-indigo-600" /> التاريخ</label>
                                <label className="flex items-center gap-1 cursor-pointer hover:text-white"><input type="checkbox" checked={ledgerPrintCols.desc} onChange={e => setLedgerPrintCols({...ledgerPrintCols, desc: e.target.checked})} className="accent-indigo-600" /> البيان</label>
                                <label className="flex items-center gap-1 cursor-pointer hover:text-white"><input type="checkbox" checked={ledgerPrintCols.category} onChange={e => setLedgerPrintCols({...ledgerPrintCols, category: e.target.checked})} className="accent-indigo-600" /> التصنيف</label>
                                <label className="flex items-center gap-1 cursor-pointer hover:text-white"><input type="checkbox" checked={ledgerPrintCols.in} onChange={e => setLedgerPrintCols({...ledgerPrintCols, in: e.target.checked})} className="accent-emerald-500" /> وارد</label>
                                <label className="flex items-center gap-1 cursor-pointer hover:text-white"><input type="checkbox" checked={ledgerPrintCols.out} onChange={e => setLedgerPrintCols({...ledgerPrintCols, out: e.target.checked})} className="accent-rose-500" /> منصرف</label>
                                <label className="flex items-center gap-1 cursor-pointer hover:text-white"><input type="checkbox" checked={ledgerPrintCols.bal} onChange={e => setLedgerPrintCols({...ledgerPrintCols, bal: e.target.checked})} className="accent-indigo-600" /> الرصيد</label>
                              </div>
                              <div className="flex gap-2 w-full lg:w-auto">
                                <button onClick={exportLedgerCSV} className="flex-1 lg:flex-initial flex items-center justify-center gap-1.5 bg-slate-705 hover:bg-slate-600 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                                  <Download size={14} /> تصدير مجمع
                                </button>
                                <button onClick={handlePrintFilteredLedger} className="flex-1 lg:flex-initial flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                                  <Printer size={14} /> طباعة الدفتر
                                </button>
                              </div>
                            </div>
                          </div>
                          
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm text-right border-collapse">
                              <thead>
                                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                                  <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800">التاريخ</th>
                                  <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800 w-1/3">البيان المالي للحركة</th>
                                  <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800">التصنيف الحسابي</th>
                                  <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-400 text-left">مدين (وارد)</th>
                                  <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-400 text-left">دائن (منصرف)</th>
                                  <th className="p-3.5 font-bold text-slate-850 dark:text-slate-200 text-left">الرصيد التراكمي المتبقي</th>
                                </tr>
                              </thead>
                              <tbody>
                                {filteredLedger.map((entry: any, index: number) => (
                                  <tr key={entry.id + index} className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-indigo-50/10 dark:hover:bg-slate-800/30 transition-all">
                                    <td className="p-3 text-slate-700 dark:text-slate-300 border-l border-slate-200 dark:border-slate-800 font-mono text-xs">{entry.date}</td>
                                    <td className="p-3 font-bold text-slate-800 dark:text-slate-101 border-l border-slate-200 dark:border-slate-800">{entry.description}</td>
                                    <td className="p-3 text-xs border-l border-slate-200 dark:border-slate-800 font-bold text-slate-500 dark:text-slate-300">
                                      {entry.category}
                                    </td>
                                    <td className="p-3 border-l border-slate-200 dark:border-slate-800 font-mono text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-500/5 text-left" dir="ltr">
                                      {entry.type === 'in' ? formatNum(entry.amount) : '-'}
                                    </td>
                                    <td className="p-3 border-l border-slate-200 dark:border-slate-800 font-mono text-rose-700 dark:text-rose-400 font-bold bg-rose-500/5 text-left" dir="ltr">
                                      {entry.type === 'out' ? formatNum(entry.amount) : '-'}
                                    </td>
                                    <td className="p-3 font-mono text-indigo-750 dark:text-indigo-300 font-extrabold bg-slate-50 dark:bg-slate-800/10 text-left" dir="ltr">
                                      {formatNum(entry.balance)}
                                    </td>
                                  </tr>
                                ))}
                                {filteredLedger.length === 0 && (
                                  <tr>
                                    <td colSpan={6} className="text-center py-16 text-slate-400 bg-slate-50/30 dark:bg-slate-800/10">
                                      <BookOpen size={48} className="mx-auto opacity-20 mb-3 text-slate-400" />
                                      <p className="font-bold text-lg text-slate-550 dark:text-slate-400">لا توجد حركات أستاذ تطابق مدخلات الفلترة والبحث</p>
                                      <p className="text-xs text-slate-400 mt-1">يرجى تعديل خيارات التصفية أو الفلترة العامة لتوسيع النطاق الحسابي.</p>
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </>
                    )}

                    {/* SUB-TAB 2: TRIAL BALANCE SHEET */}
                    {reportSubTab === 'trial' && (
                      <div className="bg-white dark:bg-slate-900 rounded-[1rem] shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden mb-6">
                        <div className="bg-slate-800 text-white p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700">
                          <div className="flex items-center gap-2 font-black text-[15px]">
                            <Layers size={20} className="text-indigo-400" />
                            ميزان المراجعة والمطابقة المزدوجة (التصنيفات المكتشفة: {tbData.length})
                          </div>
                          <div className="flex gap-2 w-full md:w-auto self-stretch md:self-auto">
                            <button onClick={exportTrialBalanceCSV} className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                              <Download size={14} /> تصدير الميزان
                            </button>
                            <button onClick={handlePrintTrialBalance} className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                              <Printer size={14} /> طباعة الميزان
                            </button>
                          </div>
                        </div>

                        <div className="p-4 bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <span className="flex items-center gap-1.5 leading-relaxed">
                            <AlertCircle size={14} className="text-indigo-500 shrink-0" />
                            ميزان المراجعة يلخص إجمالي ديون الالتزام وحركات الحسابات الدائنة والمدينة للتحقق المالي من توازن المعادلة الحسابية.
                          </span>
                          <span className={`px-3 py-1 rounded-[4px] font-bold inline-flex items-center gap-1 text-[11px] self-end sm:self-auto ${Math.abs(totalBal) < 0.01 ? 'bg-emerald-55 text-emerald-700 border border-emerald-250 dark:bg-emerald-950/40 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 border border-rose-250'}`}>
                            التحقق الثنائي للمطابقة: {Math.abs(totalBal) < 0.01 ? 'متوازن ومكتمل (0)' : `فرق المطابقة: ${formatNum(totalBal)}`}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-sm text-right border-collapse">
                            <thead>
                              <tr className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                                <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800">الحساب الرئيسي والتصنيف الحسابي</th>
                                <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-400 text-left">إجمالي المدين (الداخل)</th>
                                <th className="p-3.5 font-bold border-l border-slate-200 dark:border-slate-800 text-rose-700 dark:text-rose-400 text-left">إجمالي الدائن (الخارج)</th>
                                <th className="p-3.5 font-bold text-slate-800 dark:text-slate-200 text-left">صافي رصيد الحساب المغلق</th>
                              </tr>
                            </thead>
                            <tbody>
                              {tbData.map((e, idx) => (
                                <tr key={idx} className="border-b border-slate-100 dark:border-slate-800/55 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                                  <td className="p-3.5 font-bold text-slate-800 dark:text-slate-150 border-l border-slate-200 dark:border-slate-800">{e.category}</td>
                                  <td className="p-3.5 font-mono text-emerald-600 dark:text-emerald-400 text-left border-l border-slate-200 dark:border-slate-800" dir="ltr">{formatNum(e.debit)}</td>
                                  <td className="p-3.5 font-mono text-rose-600 dark:text-rose-400 text-left border-l border-slate-200 dark:border-slate-800" dir="ltr">{formatNum(e.credit)}</td>
                                  <td className={`p-3.5 font-mono text-left font-black ${e.balance >= 0 ? 'text-indigo-650 dark:text-indigo-400 bg-indigo-50/10' : 'text-rose-600 dark:text-rose-400 bg-rose-50/10'}`} dir="ltr">{formatNum(e.balance)}</td>
                                </tr>
                              ))}
                              {tbData.length === 0 && (
                                <tr>
                                  <td colSpan={4} className="text-center py-12 text-slate-400">لا توجد حركات أو تصنيفات مالية معرفة لتعبئة ميزان المراجعة</td>
                                </tr>
                              )}
                            </tbody>
                            {tbData.length > 0 && (
                              <tfoot className="bg-slate-100 dark:bg-slate-800 font-extrabold border-t-2 border-slate-300 dark:border-slate-700">
                                <tr>
                                  <td className="p-4 border-l border-slate-200 dark:border-slate-800">إجمالي الأرصدة المتطابقة</td>
                                  <td className="p-4 font-mono text-emerald-700 dark:text-emerald-400 text-left border-l border-slate-200 dark:border-slate-800" dir="ltr">{formatNum(totalDebit)}</td>
                                  <td className="p-4 font-mono text-rose-700 dark:text-rose-400 text-left border-l border-slate-200 dark:border-slate-800" dir="ltr">{formatNum(totalCredit)}</td>
                                  <td className={`p-4 font-mono text-left text-lg ${totalBal >= 0 ? 'text-indigo-655 dark:text-indigo-400' : 'text-rose-650 dark:text-rose-500'}`} dir="ltr">{formatNum(totalBal)}</td>
                                </tr>
                              </tfoot>
                            )}
                          </table>
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 3: PROFIT & LOSS STATEMENT */}
                    {reportSubTab === 'pl' && (
                      <div className="bg-white dark:bg-slate-900 rounded-[1rem] shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden mb-6">
                        <div className="bg-slate-800 text-white p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700">
                          <div className="flex items-center gap-2 font-black text-[15px]">
                            <TrendingUp size={20} className="text-indigo-400" />
                            قائمة الأرباح والخسائر التقديرية (قائمة الدخل ومجمل الربح المحقق)
                          </div>
                          <div className="flex gap-2 w-full md:w-auto self-stretch md:self-auto font-normal">
                            <button onClick={exportPLCSV} className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                              <Download size={14} /> تصدير القائمة
                            </button>
                            <button onClick={handlePrintPL} className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-indigo-650 hover:bg-indigo-700 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                              <Printer size={14} /> طباعة القائمة
                            </button>
                          </div>
                        </div>

                        <div className="p-6">
                          {/* Revenues section */}
                          <div className="mb-6">
                            <h3 className="text-sm font-black text-slate-800 dark:text-white border-r-4 border-emerald-500 pr-2.5 py-0.5 mb-3 flex items-center justify-between">
                              <span>أولاً: إيرادات ومداخيل النشاط التشغيلي</span>
                              <span className="text-xs text-slate-400 font-normal">نسبة التحليل الأفقي للقائمة كنسبة من الإيراد</span>
                            </h3>
                            <div className="space-y-2 bg-slate-50 dark:bg-slate-800/30 p-3 rounded-[8px] border border-slate-101">
                              {pl.revenuesList.length === 0 ? (
                                <p className="text-slate-400 text-xs py-2 text-center">لا توجد حركات إيرادات مسجلة لتحديث القائمة</p>
                              ) : (
                                pl.revenuesList.map((e, idx) => (
                                  <div key={idx} className="flex justify-between items-center text-xs text-slate-650 dark:text-slate-350 py-1.5 border-b border-slate-100 last:border-none">
                                    <span>{e.description} ({e.category})</span>
                                    <div className="flex items-center gap-3">
                                      <span className="font-mono text-emerald-650 dark:text-emerald-400 font-bold" dir="ltr">+{formatNum(e.amount)}</span>
                                      <span className="text-[10px] text-slate-400 font-mono w-10 text-left">100%</span>
                                    </div>
                                  </div>
                                ))
                              )}
                              <div className="flex justify-between items-center text-sm font-black text-slate-800 dark:text-slate-100 pt-2.5 mt-2.5 border-t border-slate-200 dark:border-slate-700">
                                <span>إجمالي الإيرادات وعوائد التشغيل (أ)</span>
                                <span className="font-mono text-emerald-600 dark:text-emerald-400" dir="ltr">{formatNum(pl.totalRevenues)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Expenses section */}
                          <div className="mb-6">
                            <h3 className="text-sm font-black text-slate-800 dark:text-white border-r-4 border-rose-500 pr-2.5 py-0.5 mb-3">
                              ثانياً: تكاليف ومصروفات التسوية والعمليات
                            </h3>
                            <div className="space-y-2 bg-slate-50 dark:bg-slate-800/30 p-3 rounded-[8px] border border-slate-101">
                              {pl.expensesList.length === 0 ? (
                                <p className="text-slate-400 text-xs py-2 text-center">لا توجد حركات مصروفات مسجلة حالياً</p>
                              ) : (
                                pl.expensesList.map((e, idx) => {
                                  const ratio = pl.totalRevenues > 0 ? (e.amount / pl.totalRevenues) * 100 : 0;
                                  return (
                                    <div key={idx} className="flex justify-between items-center text-xs text-slate-650 dark:text-slate-350 py-1.5 border-b border-slate-100 last:border-none">
                                      <span>{e.description} ({e.category})</span>
                                      <div className="flex items-center gap-3">
                                        <span className="font-mono text-rose-655 dark:text-rose-450 font-bold" dir="ltr">-{formatNum(e.amount)}</span>
                                        <span className="text-[10px] text-slate-400 font-mono w-10 text-left" dir="ltr">({ratio.toFixed(1)}%)</span>
                                      </div>
                                    </div>
                                  );
                                })
                              )}
                              <div className="flex justify-between items-center text-sm font-black text-slate-800 dark:text-slate-101 pt-2.5 mt-2.5 border-t border-slate-200 dark:border-slate-700">
                                <span>إجمالي المصروفات المدفوعة والشركات (ب)</span>
                                <span className="font-mono text-rose-600 dark:text-rose-450" dir="ltr">-{formatNum(pl.totalExpenses)}</span>
                              </div>
                            </div>
                          </div>

                          {/* Profit Summarization Block */}
                          <div className="border border-indigo-500/10 dark:border-indigo-550/20 bg-slate-50/50 dark:bg-slate-800/20 p-5 rounded-[12px]">
                            <h3 className="text-sm font-black text-slate-800 dark:text-white border-r-4 border-indigo-500 pr-2.5 py-0.5 mb-3">
                              ثالثاً: ملخص الهوامش وصافي نتائج الفترات
                            </h3>
                            <div className="space-y-3 font-normal text-xs text-slate-600 dark:text-slate-300">
                              <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-slate-805/50">
                                <span>مجمل الهامش والربح التشغيلي المباشر (أ - ب)</span>
                                <span className={`font-mono font-bold ${pl.grossProfit >= 0 ? 'text-emerald-650' : 'text-rose-650'}`} dir="ltr">{formatNum(pl.grossProfit)}</span>
                              </div>
                              <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-slate-800/50">
                                <span>تحويلات عملاء ومطابقات التدفق الداخلة الأخرى (+)</span>
                                <span className="font-mono font-bold text-emerald-650" dir="ltr">+{formatNum(pl.otherInflow)}</span>
                              </div>
                              <div className="flex justify-between py-1 border-b border-slate-200/50 dark:border-slate-800/50">
                                <span>إيداعات بنكية ومطابقات التدفق الخارجة الأخرى (-)</span>
                                <span className="font-mono font-bold text-rose-650" dir="ltr">-{formatNum(pl.otherOutflow)}</span>
                              </div>
                              
                              {/* Analytical Ratios row */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3 pt-3 border-t border-slate-200/50 dark:border-slate-700/50">
                                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-[8px] p-2.5">
                                  <span className="block text:[10px] text-slate-400 font-extrabold mb-1">حمولة ومعدل المصروفات للإيراد:</span>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-sm font-black text-indigo-650 dark:text-indigo-400" dir="ltr">{revenueToCostRatio.toFixed(1)}%</span>
                                    <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                      <div className="bg-indigo-600 h-full" style={{ width: `${Math.min(revenueToCostRatio, 100)}%` }}></div>
                                    </div>
                                  </div>
                                </div>
                                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-850 rounded-[8px] p-2.5">
                                  <span className="block text:[10px] text-slate-400 font-extrabold mb-1">هامش الأرباح التقديري الحقيقي:</span>
                                  <div className="flex items-center gap-2">
                                    <span className={`font-mono text-sm font-black ${profitMargin >= 0 ? 'text-emerald-650' : 'text-rose-600'}`} dir="ltr">{profitMargin.toFixed(1)}%</span>
                                    <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                                      <div className={`${profitMargin >= 0 ? 'bg-emerald-500' : 'bg-rose-500'} h-full`} style={{ width: `${Math.min(Math.abs(profitMargin), 100)}%` }}></div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 rounded-[8px] bg-indigo-600 text-white dark:bg-indigo-950/70 border-none shadow-md">
                              <div>
                                <h4 className="text-sm font-black">الربح الصافي / العائد التقديري للمنشأة:</h4>
                                <p className="text-[11px] text-indigo-100 mt-1">يشمل جميع حركات الداخل والخارج للفروع والأقسام تحت التصفية المذكورة.</p>
                              </div>
                              <div className="text-right sm:text-left mt-2 sm:mt-0">
                                <span className="text-2xl font-black font-mono tracking-tight text-white block" dir="ltr">
                                  {formatNum(pl.netProfit)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 4: DAILY CASH FLOW TIMELINE */}
                    {reportSubTab === 'cashflow' && (
                      <div className="bg-white dark:bg-slate-900 rounded-[1rem] shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden mb-6">
                        <div className="bg-slate-800 text-white p-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-700">
                          <div className="flex items-center gap-2 font-black text-[15px]">
                            <Activity size={20} className="text-indigo-400" />
                            التدفقات النقدية وحركة تسييل الخزائن (الأيام المسجلة: {flows.length})
                          </div>
                          <div className="flex gap-2 w-full md:w-auto self-stretch md:self-auto font-normal">
                            <button onClick={exportCashFlowCSV} className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                              <Download size={14} /> تصدير السيولة
                            </button>
                            <button onClick={handlePrintCashFlow} className="flex-1 md:flex-initial flex items-center justify-center gap-1.5 bg-indigo-650 hover:bg-indigo-700 text-white border-none text-[13px] font-bold px-4 py-2 rounded-[6px] cursor-pointer transition-all shadow-sm">
                              <Printer size={14} /> طباعة السيولة
                            </button>
                          </div>
                        </div>

                        <div className="p-4 bg-indigo-50/30 dark:bg-indigo-950/10 text-xs text-indigo-700 dark:text-indigo-300 border-b border-slate-200 flex items-center gap-1.5">
                          <Sparkles size={14} className="text-indigo-500" />
                          تتبع سرعة التدفقات المالية والنقدية اليومية بالخزينة، اضغط على أي يوم لرؤية الحركات الفردية المرتبطة به.
                        </div>

                        <div className="p-4 space-y-3">
                          {flows.length === 0 ? (
                            <p className="text-slate-400 text-center py-12">لا توجد حركات تدفقات نقدية مسجلة لعرضها</p>
                          ) : (
                            flows.map((flow, fidx) => {
                              const isExpanded = !!expandedDates[flow.date];
                              return (
                                <div key={fidx} className="border border-slate-205 dark:border-slate-800 rounded-[8px] bg-white dark:bg-slate-900 overflow-hidden shadow-sm transition-all hover:border-slate-350 dark:hover:border-slate-700">
                                  <div 
                                    onClick={() => setExpandedDates(p => ({ ...p, [flow.date]: !p[flow.date] }))}
                                    className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 cursor-pointer select-none hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
                                  >
                                    <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex flex-col items-center justify-center shrink-0">
                                        <CalendarDays size={18} className="text-indigo-500" />
                                      </div>
                                      <div>
                                        <p className="text-[15px] font-extrabold text-slate-800 dark:text-white">{flow.date}</p>
                                        <p className="text-[11px] text-slate-450">{flow.count} حركات تشغيلية</p>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
                                      <div className="bg-emerald-500/5 px-2.5 py-1.5 rounded text-emerald-600">
                                        وارد: <span className="font-bold">{formatNum(flow.inflows)}</span>
                                      </div>
                                      <div className="bg-rose-500/5 px-2.5 py-1.5 rounded text-rose-600">
                                        منصرف: <span className="font-bold">{formatNum(flow.outflows)}</span>
                                      </div>
                                      <div className={`px-2.5 py-1.5 rounded ${flow.net >= 0 ? 'bg-emerald-50 text-emerald-700 font-extrabold dark:bg-emerald-950/40 dark:text-emerald-400' : 'bg-rose-50 text-rose-700 font-extrabold dark:bg-rose-950/45 dark:text-rose-450'}`}>
                                        التدفق الحركي: <span>{formatNum(flow.net)}</span>
                                      </div>
                                      <div className="text-slate-350">
                                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                      </div>
                                    </div>
                                  </div>

                                  {isExpanded && (
                                    <div className="bg-slate-50/50 dark:bg-slate-800/10 border-t border-slate-250 dark:border-slate-800 p-4">
                                      <div className="overflow-x-auto rounded-[8px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                                        <table className="w-full text-xs text-right border-collapse">
                                          <thead>
                                            <tr className="bg-slate-50 dark:bg-slate-850 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                                              <th className="p-3 font-bold border-l border-slate-200 dark:border-slate-800">البيان والشرح الحسابي للعملية</th>
                                              <th className="p-3 font-bold border-l border-slate-200 dark:border-slate-800">التصنيف</th>
                                              <th className="p-3 font-bold border-l border-slate-200 dark:border-slate-800 text-left">الوارد (مدين)</th>
                                              <th className="p-3 font-bold text-left">المنصرف (دائن)</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {flow.transactions.map((tr: any, sIdx: number) => (
                                              <tr key={sIdx} className="hover:bg-slate-50 dark:hover:bg-slate-850 border-b border-slate-100 dark:border-slate-805 last:border-none">
                                                <td className="p-3 font-semibold text-slate-850 dark:text-slate-100 border-l border-slate-200 dark:border-slate-800">{tr.description}</td>
                                                <td className="p-3 text-slate-500 dark:text-slate-450 border-l border-slate-200 dark:border-slate-800">{tr.category}</td>
                                                <td className="p-3 text-left border-l border-slate-200 dark:border-slate-800 font-mono font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">
                                                  {tr.type === 'in' ? formatNum(tr.amount) : '-'}
                                                </td>
                                                <td className="p-3 text-left font-mono font-bold text-rose-600 dark:text-rose-455" dir="ltr">
                                                  {tr.type === 'out' ? formatNum(tr.amount) : '-'}
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    {/* SUB-TAB 5: FINANCIAL CHARTS & ANALYTICS DASHBOARD */}
                    {reportSubTab === 'visuals' && (
                      <div className="space-y-6 mb-6">
                        {/* Highlights Row */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                          <div className="bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800 rounded-[12px] p-5 shadow-sm">
                            <span className="text-slate-400 dark:text-slate-450 text-xs font-bold block mb-1">هامش العائد التشغيلي</span>
                            <div className="flex items-baseline gap-2 mt-2">
                              <span className="text-2xl font-black text-indigo-650 dark:text-indigo-400 font-mono">{profitMargin.toFixed(1)}%</span>
                              <span className="text-xs text-slate-500">من المبيعات والداخل</span>
                            </div>
                            <p className="text-xs text-slate-400 mt-2">يمثل النسبة المئوية لصافي المردود الحقيقي بعد استخلاص المصاريف من الإيراد الفعلي.</p>
                          </div>
                          
                          <div className="bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800 rounded-[12px] p-5 shadow-sm">
                            <span className="text-slate-400 dark:text-slate-450 text-xs font-bold block mb-1">كفاءة الرقابة والترشيد (النفقة)</span>
                            <div className="flex items-baseline gap-2 mt-2">
                              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-500 font-mono">{(100 - revenueToCostRatio).toFixed(1)}%</span>
                              <span className="text-xs text-slate-505">معدل البقاء والاحتفاظ</span>
                            </div>
                            <p className="text-xs text-slate-400 mt-2">يمثل الجزء المتبقي من التدفقات لكل ريال مقبوض قبل أوجه التحويل الأخرى.</p>
                          </div>

                          <div className="bg-white dark:bg-slate-900 border border-slate-205 dark:border-slate-800 rounded-[12px] p-5 shadow-sm">
                            <span className="text-slate-400 dark:text-slate-450 text-xs font-bold block mb-1">متوسط التدفق اليومي الصافي</span>
                            <div className="flex items-baseline gap-2 mt-2">
                              <span className="text-2xl font-black text-indigo-650 dark:text-indigo-400 font-mono">
                                {flows.length > 0 ? formatNum(flows.reduce((sum, e) => sum + e.net, 0) / flows.length) : '0'}
                              </span>
                              <span className="text-xs text-slate-505">ريال / يوم</span>
                            </div>
                            <p className="text-xs text-slate-400 mt-2">معدل تسييل العمليات وتسوياتها اليومية المجمعة في الخزائن الذكية.</p>
                          </div>
                        </div>

                        {/* Chart Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          
                          {/* Card 1: Cash Flow Composed Chart */}
                          <div className="bg-white dark:bg-slate-900 p-5 rounded-[12px] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                            <h3 className="text-sm font-black text-slate-800 dark:text-white border-r-3 border-indigo-500 pr-2.5 py-0.5 mb-5 flex items-center justify-between">
                              <span>مسار وسيولة التدفقات اليومية</span>
                              <span className="text-[10px] text-slate-400 font-normal">الوارد السريع مقابل الصادر التشغيلي</span>
                            </h3>
                            <div className="flex-1 min-h-[300px] h-[300px] w-full font-mono text-[11px] ltr" style={{ direction: 'ltr' }}>
                              <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={flows}>
                                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                                  <XAxis dataKey="date" stroke="#94a3b8" />
                                  <YAxis stroke="#94a3b8" />
                                  <RechartsTooltip contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '6px', color: '#fff' }} />
                                  <Legend />
                                  <Bar dataKey="inflows" name="التدفق الوارد" fill="#34d399" radius={[4, 4, 0, 0]} barSize={24} />
                                  <Bar dataKey="outflows" name="التدفق الخارج" fill="#f87171" radius={[4, 4, 0, 0]} barSize={24} />
                                  <Line type="monotone" dataKey="net" name="صافي التدفق" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} />
                                </ComposedChart>
                              </ResponsiveContainer>
                            </div>
                          </div>

                          {/* Card 2: Expense Categories Bar breakout */}
                          <div className="bg-white dark:bg-slate-900 p-5 rounded-[12px] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
                            <h3 className="text-sm font-black text-slate-800 dark:text-white border-r-3 border-rose-500 pr-2.5 py-0.5 mb-5 flex items-center justify-between">
                              <span>تفنيد بنود الصرف والمصروفات</span>
                              <span className="text-[10px] text-slate-400 font-normal">توزيع بنود ميزان المراجعة</span>
                            </h3>
                            <div className="flex-1 min-h-[300px] h-[300px] w-full font-mono text-[11px] ltr" style={{ direction: 'ltr' }}>
                              {expenseChartData.length === 0 ? (
                                <div className="h-full flex flex-col items-center justify-center text-slate-400 bg-slate-50/50 dark:bg-slate-800/10 rounded-lg">
                                  <BarChart3 size={32} className="opacity-25 mb-1 text-slate-400" />
                                  <span>لا توجد مصروفات أو شركات مسددة حالياً</span>
                                </div>
                              ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={expenseChartData} layout="vertical">
                                    <CartesianGrid strokeDasharray="3 3" opacity={0.15} horizontal={false} />
                                    <YAxis dataKey="name" type="category" stroke="#94a3b8" width={90} />
                                    <XAxis type="number" stroke="#94a3b8" />
                                    <RechartsTooltip contentStyle={{ background: '#0f172a', border: 'none', borderRadius: '6px', color: '#fff' }} />
                                    <Bar dataKey="value" name="مجموع الصرف" fill="#f87171" radius={[0, 4, 4, 0]} />
                                  </BarChart>
                                </ResponsiveContainer>
                              )}
                            </div>
                          </div>

                        </div>
                      </div>
                    )}

                  </div>
                );
              })()}
              {/* Shift Management Tab */}
              {activeTab === 'shift' && !isExporting && (
                <div className="space-y-6 mb-8">
                  <div className="bg-white dark:bg-slate-900 rounded-[4px] p-6 shadow-sm border border-slate-200 dark:border-slate-800">
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
                      <Clock className="text-brand-500" size={24} />
                      إدارة وردية الكاشير وإغلاق الخزينة (Shift Management)
                    </h2>
                    <p className="text-slate-600 dark:text-slate-400 text-sm mb-6">
                      قم بتثبيت عهدة بداية الوردية، وتعيين أسماء المستلمين، وإصدار تقرير الإغلاق الحراري الفوري للمطابقة النقدية.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-[4px] border border-slate-200 dark:border-slate-700">
                        <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                          رصيد عهدة بداية الوردية (Opening Cash)
                        </label>
                        <div className="flex gap-3">
                          <input
                            type="number"
                            value={state.openingCash || 0}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setState(prev => ({ ...prev, openingCash: val }));
                              logAuditEvent('تحديث عهدة بداية الوردية', 'الورديات', `تعديل عهدة البداية إلى ${val} ر.س`);
                            }}
                            className="flex-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-[4px] px-4 py-2.5 text-lg font-bold font-mono focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white"
                          />
                          <span className="flex items-center text-sm font-bold text-slate-500">ر.س</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">المبلغ النقدي المتاح في الخزينة قبل بدء بيع الوردية.</p>
                      </div>

                      <div className="bg-slate-50 dark:bg-slate-800/50 p-5 rounded-[4px] border border-slate-200 dark:border-slate-700 flex flex-col justify-between">
                        <div>
                          <span className="text-sm font-bold text-slate-700 dark:text-slate-300">محضر تسليم وإغلاق الوردية</span>
                          <p className="text-xs text-slate-500 mt-1">إدخال بيانات الكاشير والمستلم وطباعة محضر الفروقات والإيصال الحراري.</p>
                        </div>
                        <button
                          onClick={() => setShowShiftModal(true)}
                          className="mt-4 bg-brand-600 hover:bg-brand-700 text-white font-bold px-6 py-3 rounded-[4px] flex items-center justify-center gap-2 shadow-sm transition-all"
                        >
                          <Clock size={18} /> فتح نافذة إغلاق الوردية والحصول على التقرير
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-[4px] border border-slate-200 dark:border-slate-800">
                      <span className="text-xs font-bold text-slate-500">عهدة بداية الوردية</span>
                      <h3 className="text-2xl font-black text-slate-800 dark:text-white font-mono mt-1">{formatNum(state.openingCash || 0)} <span className="text-xs">ر.س</span></h3>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-[4px] border border-slate-200 dark:border-slate-800">
                      <span className="text-xs font-bold text-slate-500">الرصيد الدفتري المتوقع بالخزينة</span>
                      <h3 className="text-2xl font-black text-blue-600 dark:text-blue-400 font-mono mt-1">{formatNum(currentSummary.expectedCash)} <span className="text-xs">ر.س</span></h3>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-[4px] border border-slate-200 dark:border-slate-800">
                      <span className="text-xs font-bold text-slate-500">العد الفعلي الحقيقي</span>
                      <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">{formatNum(currentSummary.actualCash)} <span className="text-xs">ر.س</span></h3>
                    </div>
                  </div>
                </div>
              )}

              {/* Bank Deposits Tab */}
              {activeTab === 'bank_deposits' && !isExporting && (
                <div className="mb-8">
                  <BankDepositsTracker
                    cashDeposits={state.cashDeposits || []}
                    onAddDeposit={handleAddBankDeposit}
                    onUpdateDeposit={handleUpdateBankDeposit}
                    onDeleteDeposit={handleDeleteBankDeposit}
                    formatNum={formatNum}
                  />
                </div>
              )}

              {/* Audit & Discrepancy Alerts Tab */}
              {activeTab === 'audit_alerts' && !isExporting && (
                <div className="mb-8">
                  <DiscrepancyAuditView
                    posData={state.posData || []}
                    expectedCash={currentSummary.expectedCash}
                    physicalCash={currentSummary.physicalCash}
                    difference={currentSummary.difference}
                    openingCash={state.openingCash || 0}
                    previousBalance={state.previousBalance || 0}
                    maxVarianceThreshold={state.maxVarianceThreshold || 50}
                    onUpdateThreshold={(val) => {
                      setState(prev => ({ ...prev, maxVarianceThreshold: val }));
                      logAuditEvent('تحديث حد العجز المسموح', 'مطابقة العجز', `تعديل الحد المسموح به إلى ${val} ر.س`);
                    }}
                    onPrintAudit={(format) => handlePrintCashAudit(format)}
                    formatNum={formatNum}
                  />
                </div>
              )}

              {/* Ledger Accounts Manager Tab */}
              {activeTab === 'ledger_accounts' && !isExporting && (
                <div className="mb-8">
                  <LedgerAccountsManager
                    accounts={state.ledgerAccounts || []}
                    onAddAccount={handleAddLedgerAccount}
                    onAddEntry={handleAddLedgerEntry}
                    onDeleteEntry={handleDeleteLedgerEntry}
                    onDeleteAccount={handleDeleteLedgerAccount}
                    formatNum={formatNum}
                  />
                </div>
              )}

              {/* Multi-Branch Analytics Tab */}
              {activeTab === 'multi_analytics' && !isExporting && (
                <div className="mb-8">
                  <MultiBranchAnalytics
                    branches={branches}
                    currentBranchId={currentBranchId}
                    history={history}
                    formatNum={formatNum}
                  />
                </div>
              )}

              {/* Audit Logs Tab */}
              {activeTab === 'audit_logs' && !isExporting && (
                <div className="mb-8">
                  <AuditLogViewer
                    logs={state.auditLogs || []}
                  />
                </div>
              )}
              
              {/* Analytics Tab */}
              { (activeTab === 'analytics' && !isExporting) && (<div className="print:hidden">
                <AnalyticsView history={history} currentState={state} formatNum={formatNum} onUpdate={setState} />
              </div>
              )}
              </>
              )}
            </div>
            </div>
          )}

          {/* Right Column: Sticky Summary Dashboard */}
          {(!userProfile || userProfile.role !== 'admin' || currentBranchId) && !['history', 'ledger', 'archive', 'analytics'].includes(activeTab) && (
            <div className="w-full lg:w-80 xl:w-96 shrink-0 print:w-full">
              <div className={`sticky top-20 flex flex-col gap-4 ${isExporting ? '' : 'max-h-[calc(100vh-6rem)] overflow-y-auto'} pb-4 scrollbar-hide`}>
                <div className="mb-4 flex justify-center"><LiveClock /></div>
                <SummaryDashboard state={state} summary={currentSummary} isExport={isExporting} />
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Export Modal */}
      <AnimatePresence>
        {showExportModal && (
          <div className="fixed inset-0 z-[200] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="pro-card w-full max-w-md overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl"
            >
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
                <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Download size={20} className="text-slate-900 dark:text-white tracking-tight" /> 
                  تصدير التسوية
                </h3>
                <button onClick={() => setShowExportModal(false)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[4px] transition-colors"><X size={20} /></button>
              </div>
              <div className="p-6">
                <div className="mb-6">
                  <label className="block text-[15px] font-bold text-slate-700 dark:text-slate-300 mb-3">نوع التقرير (التفاصيل)</label>
                  <div className="grid grid-cols-3 gap-3">
                    <button 
                      onClick={() => setExportMode('summary')}
                      className={`p-3 rounded-[4px] border-2 flex flex-col items-center gap-2 transition-colors ${exportMode === 'summary' ? 'border-slate-900 bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold' : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:border-slate-600'}`}
                    >
                      <FileText size={24} />
                      <span className="font-bold">مبسط</span>
                      <span className="text-xs text-center opacity-80">التقفيل النهائي</span>
                    </button>
                    <button 
                      onClick={() => setExportMode('comprehensive')}
                      className={`p-3 rounded-[4px] border-2 flex flex-col items-center gap-2 transition-colors ${exportMode === 'comprehensive' ? 'border-slate-900 bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold' : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:border-slate-600'}`}
                    >
                      <BarChart3 size={24} />
                      <span className="font-bold">شامل</span>
                      <span className="text-xs text-center opacity-80">صفحة A4</span>
                    </button>
                    <button 
                      onClick={() => setExportMode('detailed')}
                      className={`p-3 rounded-[4px] border-2 flex flex-col items-center gap-2 transition-colors ${exportMode === 'detailed' ? 'border-slate-900 bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-bold' : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:border-slate-600'}`}
                    >
                      <BookOpen size={24} />
                      <span className="font-bold">مفصل</span>
                      <span className="text-xs text-center opacity-80">كل الجداول</span>
                    </button>
                  </div>
                </div>
                
                <div className="flex gap-2 w-full mt-4">
                  <button 
                    onClick={() => handleExport('a4')}
                    disabled={isExporting}
                    className="flex-1 bg-brand-500 text-white border-none hover:bg-blue-700 text-white py-3 rounded-[4px] font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isExporting ? 'جاري التحضير...' : (
                      <>
                        {exportMode === 'summary' ? <Download size={20} /> : <Printer size={20} />} طباعة A4
                      </>
                    )}
                  </button>
                  
                  {exportMode === 'summary' && (
                    <button 
                      onClick={() => handleExport('thermal')}
                      disabled={isExporting}
                      className="flex-1 bg-slate-800 text-white py-3 rounded-[4px] font-bold hover:bg-slate-900 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Printer size={20} /> حراري
                    </button>
                  )}
                </div>
                
                {/* Direct Pixel-Perfect PDF Export Button */}
                {(exportMode === 'summary' || exportMode === 'comprehensive') && (
                  <button
                    onClick={() => handleExportDirectPDF(exportMode === 'summary' ? 'daily' : 'comprehensive_a4')}
                    disabled={isGeneratingAppPdf}
                    className="w-full mt-3 bg-emerald-600 text-white border-none py-3 rounded-[4px] font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
                  >
                    <Download size={20} /> {isGeneratingAppPdf ? 'جاري تصدير PDF...' : 'تحميل كـ PDF رسمي معتمد'}
                  </button>
                )}
                
                {exportMode === 'summary' && (
                    <button 
                      onClick={handleCopyDailyReport}
                      className="w-full mt-3 btn-success text-white py-3 rounded-[4px] font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <Copy size={20} /> نسخ التقرير النصي
                    </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      

      {/* View Snapshot Modal */}
      <AnimatePresence>
        {viewSnapshot && (
          <div className="fixed inset-0 z-[100] bg-slate-900/65 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="pro-card w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl"
            >
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 shrink-0">
                <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <CalendarDays size={20} className="text-slate-900 dark:text-white tracking-tight" /> 
                  تفاصيل يوم: {viewSnapshot.state.date}
                </h3>
                <div className="flex items-center gap-2">
                  <div className="flex bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-white tracking-tight rounded-[4px] overflow-hidden border border-slate-300 dark:border-slate-600">
                    <button onClick={() => { setViewSnapshot(null); handlePrintHistory(viewSnapshot, 'a4'); }} className="hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 px-3 py-1.5 text-[15px] font-bold transition-colors border-l border-slate-300 dark:border-slate-600 flex items-center gap-1" title="طباعة A4"><Printer size={16} /> A4</button>
                    <button onClick={() => { setViewSnapshot(null); handlePrintHistory(viewSnapshot, 'thermal'); }} className="hover:bg-slate-100 dark:hover:bg-slate-800 dark:bg-slate-800 px-3 py-1.5 text-[15px] font-bold transition-colors" title="طباعة حراري">حراري</button>
                  </div>
                  <button onClick={() => setViewSnapshot(null)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[4px] transition-colors"><X size={20} /></button>
                </div>
              </div>
              <div className="p-4 overflow-y-auto bg-slate-100 dark:bg-slate-800">
                <SummaryDashboard state={viewSnapshot.state} summary={viewSnapshot.summary} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      

      {/* Fund Manager Modal */}
      <AnimatePresence>
        {managingFund && state[managingFund.field].find(f => f.id === managingFund.item.id) && (
          <FundManagerModal 
            fund={state[managingFund.field].find(f => f.id === managingFund.item.id)}
            field={managingFund.field}
            ledgerEntries={generateLedgerEntries()}
            onUpdate={updateTransaction}
            onAdjustFund={adjustFundAmount}
            onResetFund={resetFundAmount}
            onEditHistory={editFundHistoryEntry}
            onDeleteHistory={deleteFundHistoryEntry}
            onArchive={archivePendingFund}
            onClose={() => setManagingFund(null)}
            formatNum={formatNum}
            showToast={showToast}
            companyName={companyName}
          />
        )}
      </AnimatePresence>
      

      <SettingsModalComponent
        show={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        companyName={companyName}
        setCompanyName={setCompanyName}
        appLogoUrl={appLogoUrl}
        setAppLogoUrl={setAppLogoUrl}
        faviconLogoUrl={faviconLogoUrl}
        setFaviconLogoUrl={setFaviconLogoUrl}
        pwaLogoUrl={pwaLogoUrl}
        setPwaLogoUrl={setPwaLogoUrl}
        printLogoUrl={printLogoUrl}
        setPrintLogoUrl={setPrintLogoUrl}
        theme={theme}
        setTheme={setTheme}
        uiScale={uiScale}
        setUiScale={setUiScale}
        thermalMargins={thermalMargins}
        setThermalMargins={setThermalMargins}
        clearHistory={clearHistory}
        branches={branches}
        adminUsers={adminUsers}
        handleUpdateBranch={handleUpdateBranch}
        handleDeleteBranch={handleDeleteBranch}
        handleUpdateUser={handleUpdateUser}
        setShowAddBranchModal={setShowAddBranchModal}
        user={user}
        userProfile={userProfile}
        savedNames={state.savedNames}
        addSavedName={addSavedName}
        removeSavedName={removeSavedName}
        handleSaveCompanySettings={handleSaveCompanySettingsToDb}
        isSavingSettings={isSavingSettings}
      />

      {/* Toast Notification */}
      
      {toast && (
        <div className={`fixed bottom-24 md:bottom-8 left-1/2 z-[200] px-6 py-3 rounded-full shadow-lg font-bold text-white flex items-center gap-2 whitespace-nowrap ${toast.type === 'success' ? 'btn-success' : 'bg-rose-600'}`}>
          {toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          {toast.message}
        </div>
      )}
      

      {/* Confirm Dialog */}
      
      {confirmDialog && (
        <div className="fixed inset-0 z-[200] bg-slate-100 dark:bg-slate-800/500 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
          <div className="pro-card w-full max-w-sm overflow-hidden">
            <div className="p-6 text-center">
              <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
              <p className="text-lg font-bold text-slate-800 dark:text-slate-200 mb-2">تأكيد الإجراء</p>
              <p className="text-slate-600 dark:text-slate-400 mb-6">{confirmDialog.message}</p>
              <div className="flex gap-3">
                <button onClick={() => { confirmDialog.onConfirm(); setConfirmDialog(null); }} className="flex-1 bg-brand-500 text-white border-none hover:bg-blue-700 text-white py-2 rounded-[4px] font-bold hover:bg-slate-800 transition-colors">تأكيد</button>
                <button onClick={() => setConfirmDialog(null)} className="flex-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 py-2 rounded-[4px] font-bold hover:bg-slate-200 dark:hover:bg-slate-700 dark:bg-slate-700 transition-colors">إلغاء</button>
              </div>
            </div>
          </div>
        </div>
      )}
      

      {/* Networks Modal */}
      
      {activeNetworkPosId && activePos && (
        <div className="fixed inset-0 z-[100] bg-slate-100 dark:bg-slate-800/500 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
          <div className="pro-card w-full max-w-md overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
              <h3 className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <CreditCard size={20} className="text-amber-600" /> 
                مبالغ الشبكات - {activePos.name}
              </h3>
              <button onClick={() => setActiveNetworkPosId(null)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[4px] transition-colors flex items-center gap-1 text-[15px] font-bold"><ArrowRight size={18} /> رجوع</button>
            </div>
            <div className="p-4 max-h-[60vh] overflow-y-auto">
              {activePos.networks.map((amount, idx) => (
                <div key={idx} className="flex gap-2 mb-3">
                  <span className="text-slate-400 text-[15px] mt-2">{idx + 1}.</span>
                  <Input 
                    type="number" 
                    value={amount !== undefined ? round2(amount) : ''} 
                    onChange={(e: any) => {
                      const newNetworks = [...activePos.networks];
                      newNetworks[idx] = Number(e.target.value);
                      setState(prev => ({
                        ...prev,
                        posData: prev.posData.map(p => p.id === activePos.id ? { ...p, networks: newNetworks } : p)
                      }));
                    }} 
                    dir="ltr" 
                    className="text-left" 
                  />
                  <button 
                    onClick={() => {
                      const newNetworks = activePos.networks.filter((_, i) => i !== idx);
                      setState(prev => ({
                        ...prev,
                        posData: prev.posData.map(p => p.id === activePos.id ? { ...p, networks: newNetworks } : p)
                      }));
                    }}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-[4px]"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              <button 
                onClick={() => {
                  setState(prev => ({
                    ...prev,
                    posData: prev.posData.map(p => p.id === activePos.id ? { ...p, networks: [...p.networks, 0] } : p)
                  }));
                }}
                className="w-full py-2 border-2 border-dashed border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 rounded-[4px] hover:border-slate-300 dark:border-slate-600 hover:text-slate-900 dark:text-white tracking-tight transition-colors flex items-center justify-center gap-2 font-medium mt-2"
              >
                <Plus size={18} /> إضافة مبلغ شبكة جديد
              </button>
            </div>
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center">
              <span className="font-bold text-slate-600 dark:text-slate-400">إجمالي الشبكات:</span>
              <span className="font-black text-amber-600 text-lg" dir="ltr">{formatNum(sumNetworks(activePos.networks))}</span>
            </div>
            <div className="p-4 pt-0 bg-slate-50 dark:bg-slate-800/50">
              <button onClick={() => setActiveNetworkPosId(null)} className="w-full bg-brand-500 text-white border-none hover:bg-blue-700 text-white py-2 rounded-[4px] font-bold hover:bg-slate-800 transition-colors">
                موافق
              </button>
            </div>
          </div>
        </div>
      )}
      

      {/* Add Branch Modal */}
      
      {showAddBranchModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm print:hidden" dir="rtl">
          <div className="pro-card w-full max-w-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
              <h3 className="font-bold text-slate-800 dark:text-slate-200 text-lg flex items-center gap-2">
                <Plus className="text-slate-900 dark:text-white tracking-tight" size={20} />
                إضافة شركة / فرع جديد
              </h3>
              <button disabled={loading} onClick={() => { setShowAddBranchModal(false); setNewBranchName(''); setNewBranchCompany(''); }} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[4px] transition-colors flex items-center gap-1 text-[15px] font-bold"><ArrowRight size={18} /> رجوع</button>
            </div>
            <form onSubmit={handleAddBranchSubmit} className="p-6 flex flex-col gap-4">
              <div>
                <label className="block text-[14px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">اسم الشركة</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: شركة الأمل المحدودة"
                  value={newBranchCompany}
                  onChange={(e) => setNewBranchCompany(e.target.value)}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-[4px] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-transparent transition-all"
                />
              </div>
              <div>
                <label className="block text-[14px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">اسم الفرع / الجهاز</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: فرع المدينة أو جهاز رقم 1"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-[4px] px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-transparent transition-all"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !newBranchName.trim() || !newBranchCompany.trim()}
                className="w-full bg-brand-500 text-white border-none hover:bg-blue-700 outline-none text-white font-bold py-3 px-4 rounded-[4px] hover:bg-slate-800 transition-all shadow-sm shadow-black/10 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 active:scale-95"
              >
                {loading ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <CheckCircle2 size={20} />}
                إضافة
              </button>
            </form>
          </div>
        </div>
      )}
      

      
      {showAuthModal && createPortal(
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm print:hidden" dir="rtl">
          <div className="pro-card w-full max-w-sm overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
              <h3 className="font-bold text-slate-800 dark:text-slate-200 text-lg flex items-center gap-2">
                <LogIn className="text-slate-900 dark:text-white tracking-tight" size={24} />
                {isSignUp ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}
              </h3>
              <button onClick={() => setShowAuthModal(false)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[4px] transition-colors"><X size={20} /></button>
            </div>
            <div className="p-6">
              {authError && (
                <div className="mb-4 bg-red-50 text-red-700 p-3 rounded-[4px] text-[15px] font-bold border border-red-200 flex items-center gap-2">
                  <AlertCircle size={18} className="shrink-0" />
                  {authError}
                </div>
              )}
              <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4">
                <div>
                  <label className="block text-[15px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">البريد الإلكتروني</label>
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-[4px] px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[15px] font-bold text-slate-700 dark:text-slate-300 mb-1.5">كلمة المرور</label>
                  <input
                    type="password"
                    required
                    dir="ltr"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-[4px] px-4 py-3 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition-all font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-brand-500 text-white border-none hover:bg-blue-700 text-white font-bold py-3.5 px-4 rounded-[4px] mt-2 hover:bg-slate-800 transition-all shadow-sm active:scale-95"
                >
                  {isSignUp ? 'إنشاء الحساب' : 'دخول'}
                </button>
              </form>

              <div className="mt-5 relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-700"></div>
                </div>
                <div className="relative flex justify-center text-[15px]">
                  <span className="px-2 bg-white dark:bg-slate-900 print:bg-white text-slate-500 dark:text-slate-400 font-medium">أو</span>
                </div>
              </div>

              <button
                onClick={handleGoogleLogin}
                className="mt-5 w-full bg-white dark:bg-slate-900 print:bg-white border-2 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold py-3 px-4 rounded-[4px] hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-800/50 hover:border-slate-300 dark:border-slate-600 transition-all active:scale-95 flex items-center justify-center gap-3"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                المتابعة بواسطة Google
              </button>

              <div className="mt-6 text-center">
                <button
                  onClick={() => { setIsSignUp(!isSignUp); setAuthError(''); }}
                  className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:text-white tracking-tight font-bold transition-colors text-[15px] relative after:bg-brand-500 text-white border-none hover:bg-blue-700 after:absolute after:h-[2px] after:w-0 hover:after:w-full after:bottom-0 after:-right-0 after:transition-all after:duration-300"
                >
                  {isSignUp ? 'لدي حساب بالفعل، تسجيل الدخول' : 'جديد؟ قم بإنشاء حساب'}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      
      </div>

      {printView === 'comprehensive_a4' && <ComprehensivePrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} />}
      {printView === 'daily' && <DailyPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} />}
      {printView === 'daily_thermal' && <DailyPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} printFormat="thermal" thermalMargins={thermalMargins} />}
      {printView === 'history' && printSnapshot && <DailyPrintView companyName={companyName} state={printSnapshot.state} summary={printSnapshot.summary} formatNum={formatNum} />}
      {printView === 'history_thermal' && printSnapshot && <DailyPrintView companyName={companyName} state={printSnapshot.state} summary={printSnapshot.summary} formatNum={formatNum} printFormat="thermal" thermalMargins={thermalMargins} />}
      {printView === 'pending' && <PendingPrintView companyName={companyName} pendingOwedToUs={state.pendingFundsOwedToUs} pendingOwedByUs={state.pendingFundsOwedByUs} formatNum={formatNum} />}
      {printView === 'pos' && activePrintPosId && state.posData.find(p => p.id === activePrintPosId) && (
        <PosPrintView companyName={companyName} pos={state.posData.find(p => p.id === activePrintPosId)} summary={currentSummary} formatNum={formatNum} date={state.date} printFormat="a4" />
      )}
      {printView === 'pos_thermal' && activePrintPosId && state.posData.find(p => p.id === activePrintPosId) && (
        <PosPrintView companyName={companyName} pos={state.posData.find(p => p.id === activePrintPosId)} summary={currentSummary} formatNum={formatNum} date={state.date} printFormat="thermal" thermalMargins={thermalMargins} />
      )}
      {printView === 'cash_audit' && <CashAuditPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} shiftInfo={shiftInfo} printFormat="a4" />}
      {printView === 'cash_audit_thermal' && <CashAuditPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} shiftInfo={shiftInfo} printFormat="thermal" thermalMargins={thermalMargins} />}
      
      {showShiftModal && (
        <ShiftManagementModal
          show={showShiftModal}
          onClose={() => setShowShiftModal(false)}
          openingCash={state.openingCash || 0}
          onUpdateOpeningCash={(val) => {
            setState(prev => ({ ...prev, openingCash: val }));
            logAuditEvent('تحديث عهدة البداية', 'الورديات', `تعديل عهدة البداية إلى ${val} ر.س`);
          }}
          shiftInfo={shiftInfo}
          onUpdateShiftInfo={(info) => setShiftInfo(prev => ({ ...prev, ...info }))}
          onExecuteHandover={() => {
            logAuditEvent('إغلاق الوردية', 'الورديات', `تسليم الوردية بواسطة ${shiftInfo.cashierName || 'أمين الخزينة'} إلى ${shiftInfo.receiverName || 'المستلّم'}`);
            setShowShiftModal(false);
            setPrintView('cash_audit_thermal');
            setTimeout(() => window.print(), 300);
          }}
          expectedCash={currentSummary.expectedCash}
          physicalCash={currentSummary.physicalCash}
          difference={currentSummary.difference}
          formatNum={formatNum}
        />
      )}

      {showCalculator && <CalculatorWidget onClose={() => setShowCalculator(false)} />}
      
      {pdfCaptureView !== 'none' && (
        <div 
          id="hidden-pdf-capture-target" 
          className="fixed bg-white text-slate-950 p-10 z-[250] text-right" 
          style={{ 
            left: '-9999px', 
            top: 0, 
            width: '794px', 
            minHeight: '1123px',
            direction: 'rtl',
            fontFamily: 'Cairo, sans-serif'
          }}
        >
          {pdfCaptureView === 'comprehensive_a4' && <ComprehensivePrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} />}
          {pdfCaptureView === 'daily' && <DailyPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} />}
          {pdfCaptureView === 'pending' && <PendingPrintView companyName={companyName} pendingOwedToUs={state.pendingFundsOwedToUs} pendingOwedByUs={state.pendingFundsOwedByUs} formatNum={formatNum} />}
        </div>
      )}
      
      {thermalPreviewData && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm print:hidden">
          <div className="bg-slate-100 dark:bg-slate-800 rounded-[4px] shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 print:bg-white flex justify-between items-center">
              <h2 className="font-bold text-lg">معاينة وتخصيص الإيصال الحراري</h2>
              <button onClick={() => setThermalPreviewData(null)} className="text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-[4px] transition-colors flex items-center gap-1 text-[15px] font-bold"><ArrowRight size={18} /> رجوع</button>
            </div>
            
            <div className="p-4 bg-white dark:bg-slate-900 print:bg-white border-b border-slate-200 dark:border-slate-700 flex flex-col gap-4">
              <p className="text-[15px] text-slate-500 dark:text-slate-400 text-center font-bold">هوامش الطباعة (اسحب المسطرة لتوسيط الإيصال)</p>
              <div className="grid grid-cols-2 gap-4">
                 <div className="flex flex-col gap-1 bg-slate-50 dark:bg-slate-800/50/50 p-2.5 rounded-[4px] border border-gray-200">
                   <div className="flex justify-between items-center px-1">
                     <span className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">أعلى (Top)</span>
                     <span className="font-bold text-[15px] text-slate-800 dark:text-slate-200 font-bold">{thermalMargins.top}px</span>
                   </div>
                   <input type="range" min="0" max="100" value={thermalMargins.top} onChange={(e) => setThermalMargins(p => ({...p, top: parseInt(e.target.value)}))} className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-[4px] appearance-none cursor-pointer accent-slate-900" />
                 </div>
                 <div className="flex flex-col gap-1 bg-slate-50 dark:bg-slate-800/50/50 p-2.5 rounded-[4px] border border-gray-200 hidden">
                   <div className="flex justify-between items-center px-1">
                     <span className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">أسفل</span>
                     <span className="font-bold text-[15px] text-slate-800 dark:text-slate-200 font-bold">0px</span>
                   </div>
                   <input type="range" min="0" max="100" value="0" disabled className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-[4px] appearance-none cursor-not-allowed accent-gray-400" />
                 </div>
                 <div className="flex flex-col gap-1 bg-slate-50 dark:bg-slate-800/50/50 p-2.5 rounded-[4px] border border-gray-200">
                   <div className="flex justify-between items-center px-1">
                     <span className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">اليمين (Right)</span>
                     <span className="font-bold text-[15px] text-slate-800 dark:text-slate-200 font-bold">{thermalMargins.right}px</span>
                   </div>
                   <input type="range" min="0" max="200" value={thermalMargins.right} onChange={(e) => setThermalMargins(p => ({...p, right: parseInt(e.target.value)}))} className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-[4px] appearance-none cursor-pointer accent-slate-900" />
                 </div>
                 <div className="flex flex-col gap-1 bg-slate-50 dark:bg-slate-800/50/50 p-2.5 rounded-[4px] border border-gray-200">
                   <div className="flex justify-between items-center px-1">
                     <span className="text-[15px] font-semibold text-slate-600 dark:text-slate-400">اليسار (Left)</span>
                     <span className="font-bold text-[15px] text-slate-800 dark:text-slate-200 font-bold">{thermalMargins.left}px</span>
                   </div>
                   <input type="range" min="0" max="200" value={thermalMargins.left} onChange={(e) => setThermalMargins(p => ({...p, left: parseInt(e.target.value)}))} className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-[4px] appearance-none cursor-pointer accent-slate-900" />
                 </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 flex justify-center bg-slate-200 dark:bg-slate-700 shadow-inner">
              <div className="relative mx-auto shrink-0 bg-white dark:bg-slate-900 print:bg-white shadow border border-slate-300 dark:border-slate-600" style={{ width: '80mm', minHeight: '100mm' }}>
                <div id="thermal-receipt-preview-export">
                  {thermalPreviewData.type === 'daily' && <DailyPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} printFormat="thermal" thermalMargins={thermalMargins} isPreviewMode={true} />}
                  {thermalPreviewData.type === 'history' && <DailyPrintView companyName={companyName} state={thermalPreviewData.snap.state} summary={thermalPreviewData.snap.summary} formatNum={formatNum} printFormat="thermal" thermalMargins={thermalMargins} isPreviewMode={true} />}
                  {thermalPreviewData.type === 'pos' && <PosPrintView companyName={companyName} pos={state.posData.find(p => p.id === thermalPreviewData.id)} summary={currentSummary} formatNum={formatNum} date={state.date} printFormat="thermal" thermalMargins={thermalMargins} isPreviewMode={true} />}
                  {thermalPreviewData.type === 'cash_audit' && <CashAuditPrintView companyName={companyName} state={state} summary={currentSummary} formatNum={formatNum} shiftInfo={shiftInfo} printFormat="thermal" thermalMargins={thermalMargins} isPreviewMode={true} />}
                </div>
                {/* Margin overlays */}
                <div className="absolute inset-y-0 right-0 border-l-2 border-dashed border-slate-300 dark:border-slate-600/60 bg-slate-100 dark:bg-slate-800/50 pointer-events-none flex items-center justify-center transition-all" style={{ width: thermalMargins.right }}><span className="-rotate-90 text-[10px] text-slate-900 dark:text-white font-bold mix-blend-multiply opacity-50 whitespace-nowrap">{thermalMargins.right}px</span></div>
                <div className="absolute inset-y-0 left-0 border-r-2 border-dashed border-slate-300 dark:border-slate-600/60 bg-slate-100 dark:bg-slate-800/50 pointer-events-none flex items-center justify-center transition-all" style={{ width: thermalMargins.left }}><span className="rotate-90 text-[10px] text-slate-900 dark:text-white font-bold mix-blend-multiply opacity-50 whitespace-nowrap">{thermalMargins.left}px</span></div>
                <div className="absolute inset-x-0 top-0 border-b-2 border-dashed border-slate-300 dark:border-slate-600/60 bg-slate-100 dark:bg-slate-800/50 pointer-events-none flex justify-center items-center transition-all" style={{ height: thermalMargins.top }}><span className="text-[10px] text-slate-900 dark:text-white font-bold mix-blend-multiply opacity-50">{thermalMargins.top}px</span></div>
              </div>
            </div>
            
            <div className="p-4 bg-white dark:bg-slate-900 print:bg-white border-t border-slate-200 dark:border-slate-700 flex flex-col gap-3">
              <button 
                onClick={async () => {
                  const element = document.getElementById('thermal-receipt-preview-export');
                  if (!element) return;
                  try {
                    const htmlToImage = await import('html-to-image');
                    const dataUrl = await htmlToImage.toPng(element, { quality: 1, backgroundColor: '#ffffff', pixelRatio: 2 });
                    const link = document.createElement('a');
                    link.download = `receipt-${state.date.split('/').join('-')}.png`;
                    link.href = dataUrl;
                    link.click();
                  } catch (err) {
                    console.error("Failed to export image", err);
                  }
                }}
                className="w-full btn-success text-white py-3 rounded-[4px] font-bold hover:bg-emerald-700 transition-colors flex justify-center items-center gap-2"
              >
                <Download size={20} /> تصدير كصورة (Image)
              </button>
              <button 
                onClick={() => {
                  let v = '';
                  if (thermalPreviewData.type === 'daily') {
                    setPrintView('daily_thermal');
                    v = 'daily_thermal';
                  } else if (thermalPreviewData.type === 'history') {
                    setPrintSnapshot({ state: thermalPreviewData.snap.state, summary: thermalPreviewData.snap.summary });
                    setPrintView('history_thermal');
                    v = 'history_thermal';
                  } else if (thermalPreviewData.type === 'pos') {
                    setActivePrintPosId(thermalPreviewData.id!);
                    setPrintView('pos_thermal');
                    v = 'pos_thermal';
                  } else if (thermalPreviewData.type === 'cash_audit') {
                    setPrintView('cash_audit_thermal');
                    v = 'cash_audit_thermal';
                  }
                  setThermalPreviewData(null);
                  setIsExporting(true);
                  if (v !== '') {
                    setTimeout(() => {
                      window.print();
                    }, 500);
                  }
                }}
                className="w-full bg-brand-500 text-white hover:bg-blue-700 py-3 rounded-[4px] font-bold hover:bg-slate-800 transition-colors flex justify-center items-center gap-2"
              >
                <Printer size={20} /> طباعة حراري الآن
              </button>
            </div>
          </div>
        </div>
      )}

      
      

      {/* 6. Floating Action Button (FAB) */}
      <button
        onClick={() => setShowShiftModal(true)}
        className="fixed bottom-6 left-6 z-50 flex items-center gap-2.5 bg-gradient-to-r from-brand-600 to-brand-700 hover:from-brand-700 hover:to-brand-800 text-white px-5 py-3.5 rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all font-bold cursor-pointer ring-4 ring-brand-500/20 text-sm print:hidden"
        title="إغلاق أو بدء وردية جديدة"
      >
        <Plus size={20} className="stroke-[3]" />
        <span>+ بدء وردية جديدة</span>
      </button>

      {/* Signature */}
      <div className="py-6 text-center text-slate-400 text-xs font-medium print:hidden">
        تم التطوير بواسطة <span className="font-bold text-slate-900 dark:text-white tracking-tight">Eng. Khaled Rizk</span> &copy; {new Date().getFullYear()}
      </div>
    </div>
  );
}
