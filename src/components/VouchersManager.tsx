import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, Plus, Printer, Trash2, Search, CheckCircle2, User, 
  CalendarDays, Wallet, X, Check, ArrowUpRight, PlusCircle, Sparkles, Building2, Eye, Edit
} from 'lucide-react';
import { db } from '../firebase';
import { collection, doc, getDocs, setDoc, query, orderBy, deleteDoc } from 'firebase/firestore';

export interface Employee {
  id: string;
  name: string;
  title?: string;
  baseSalary: number;
  phone?: string;
  createdAt: number;
}

export interface SalaryVoucher {
  id: string;
  employeeId: string;
  employeeName: string;
  month: string;
  amount: number;
  notes?: string;
  signature: string; // Base64 signature image
  createdAt: number;
  createdBy: string;
  branchId: string;
}

interface VouchersManagerProps {
  currentBranchId: string;
  userProfile: any;
  state: any;
  setState: React.Dispatch<React.SetStateAction<any>>;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  formatNum: (num: number) => string;
  companyName: string;
  showPrintLogo?: boolean;
  printLogoUrl?: string;
  onClose?: () => void;
  branches?: any[];
  onBranchChange?: (branchId: string) => void;
}

// Interactive signature pad component
export const SignaturePad = ({ 
  onSave, 
  onClear, 
  value 
}: { 
  onSave: (dataUrl: string) => void; 
  onClear: () => void; 
  value?: string;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasSigned, setHasSigned] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.strokeStyle = '#0f172a'; // Dark slate for realistic ink
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Support scale ratio if canvas internal size differs from screen size
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    if ('touches' in e) {
      if (e.touches.length === 0) return { x: 0, y: 0 };
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY
      };
    } else {
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const coords = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
    setHasSigned(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const coords = getCoordinates(e);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      const dataUrl = canvas.toDataURL();
      onSave(dataUrl);
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
    onClear();
  };

  return (
    <div className="space-y-2">
      <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900/40 p-1">
        {value ? (
          <div className="h-[180px] w-full flex items-center justify-center bg-white dark:bg-slate-900">
            <img src={value} alt="التوقيع" className="max-h-[160px] object-contain" referrerPolicy="no-referrer" />
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            width={500}
            height={180}
            className="w-full h-[180px] block cursor-crosshair touch-none bg-white dark:bg-slate-900"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
          />
        )}
      </div>
      <div className="flex justify-between items-center text-right" dir="rtl">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {value ? "التوقيع مسجل بنجاح" : "وقع بإصبعك أو باستخدام الماوس داخل المربع أعلاه"}
        </span>
        {!value && hasSigned && (
          <button
            type="button"
            onClick={clearCanvas}
            className="text-xs font-semibold px-3 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg border border-rose-200 transition-all active:scale-95"
          >
            مسح التوقيع
          </button>
        )}
      </div>
    </div>
  );
};

export const VouchersManager = ({
  currentBranchId,
  userProfile,
  state,
  setState,
  showToast,
  formatNum,
  companyName,
  showPrintLogo = true,
  printLogoUrl,
  onClose,
  branches,
  onBranchChange
}: VouchersManagerProps) => {
  const activeBranch = branches?.find(b => b.id === currentBranchId);
  const [subTab, setSubTab] = useState<'vouchers' | 'employees'>('vouchers');
  
  // Data lists
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [vouchers, setVouchers] = useState<SalaryVoucher[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonthFilter, setSelectedMonthFilter] = useState('');

  // Modals
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [showAddVoucherModal, setShowAddVoucherModal] = useState(false);
  const [showPrintVouchersModal, setShowPrintVouchersModal] = useState<SalaryVoucher[] | null>(null);

  // Editing State
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [editingVoucher, setEditingVoucher] = useState<SalaryVoucher | null>(null);
  const [editVoucherMonth, setEditVoucherMonth] = useState('');
  const [editVoucherAmount, setEditVoucherAmount] = useState('');
  const [editVoucherNotes, setEditVoucherNotes] = useState('');

  // New Employee Form
  const [empName, setEmpName] = useState('');
  const [empTitle, setEmpTitle] = useState('');
  const [empSalary, setEmpSalary] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [isSavingEmployee, setIsSavingEmployee] = useState(false);

  // New Voucher Form (Supports Batch & Individual)
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
  const [individualAmounts, setIndividualAmounts] = useState<Record<string, string>>({});
  const [individualNotes, setIndividualNotes] = useState<Record<string, string>>({});
  const [selectedVoucherIds, setSelectedVoucherIds] = useState<string[]>([]);

  const [voucherMonth, setVoucherMonth] = useState(() => {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  });
  const [voucherNotes, setVoucherNotes] = useState('');
  const [voucherSignature, setVoucherSignature] = useState('');
  const [recordInExpenses, setRecordInExpenses] = useState(true);
  const [isSavingVoucher, setIsSavingVoucher] = useState(false);

  // Load Initial Data
  useEffect(() => {
    if (!currentBranchId) {
      setLoading(false);
      return;
    }
    loadAllData();
  }, [currentBranchId]);

  const loadAllData = async () => {
    setLoading(true);
    try {
      // 1. Load Employees
      const empQ = query(collection(db, `branches/${currentBranchId}/employees`), orderBy('createdAt', 'desc'));
      const empSnap = await getDocs(empQ);
      const loadedEmployees = empSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Employee));
      setEmployees(loadedEmployees);

      // Auto-prefill individualAmounts map
      const initialAmounts: Record<string, string> = {};
      loadedEmployees.forEach(e => {
        initialAmounts[e.id] = e.baseSalary.toString();
      });
      setIndividualAmounts(initialAmounts);

      // 2. Load Vouchers
      const vQ = query(collection(db, `branches/${currentBranchId}/salary_vouchers`), orderBy('createdAt', 'desc'));
      const vSnap = await getDocs(vQ);
      const loadedVouchers = vSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as SalaryVoucher));
      setVouchers(loadedVouchers);
    } catch (error) {
      console.error("Error loading vouchers/employees data:", error);
      showToast("خطأ أثناء تحميل كشوف الرواتب والموظفين", "error");
    } finally {
      setLoading(false);
    }
  };

  // Create New Employee
  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empSalary.trim()) {
      showToast("الرجاء ملء اسم الموظف والراتب الأساسي", "warning");
      return;
    }

    setIsSavingEmployee(true);
    try {
      if (editingEmployeeId) {
        // Edit Mode
        const updatedEmployee: Employee = {
          id: editingEmployeeId,
          name: empName.trim(),
          baseSalary: parseFloat(empSalary),
          createdAt: employees.find(emp => emp.id === editingEmployeeId)?.createdAt || Date.now()
        };
        
        if (empTitle.trim()) {
          updatedEmployee.title = empTitle.trim();
        }
        if (empPhone.trim()) {
          updatedEmployee.phone = empPhone.trim();
        }

        await setDoc(doc(db, `branches/${currentBranchId}/employees`, editingEmployeeId), updatedEmployee);
        
        setEmployees(prev => prev.map(emp => emp.id === editingEmployeeId ? updatedEmployee : emp));
        
        setIndividualAmounts(prev => ({
          ...prev,
          [editingEmployeeId]: empSalary
        }));

        showToast(`تم تحديث بيانات الموظف ${empName} بنجاح`, "success");
        
        setEditingEmployeeId(null);
        setEmpName('');
        setEmpTitle('');
        setEmpSalary('');
        setEmpPhone('');
        setShowAddEmployeeModal(false);
      } else {
        // Add Mode
        const empId = 'emp_' + Date.now();
        const newEmployee: Employee = {
          id: empId,
          name: empName.trim(),
          baseSalary: parseFloat(empSalary),
          createdAt: Date.now()
        };
        
        if (empTitle.trim()) {
          newEmployee.title = empTitle.trim();
        }
        if (empPhone.trim()) {
          newEmployee.phone = empPhone.trim();
        }

        await setDoc(doc(db, `branches/${currentBranchId}/employees`, empId), newEmployee);
        setEmployees(prev => [newEmployee, ...prev]);
        
        // Add to individual amounts
        setIndividualAmounts(prev => ({
          ...prev,
          [empId]: empSalary
        }));

        showToast(`تمت إضافة الموظف ${empName} بنجاح`, "success");
        
        // Reset Form
        setEmpName('');
        setEmpTitle('');
        setEmpSalary('');
        setEmpPhone('');
        setShowAddEmployeeModal(false);
      }
    } catch (err) {
      console.error("Error saving employee:", err);
      showToast(editingEmployeeId ? "فشل تحديث بيانات الموظف في السحابة" : "فشل حفظ الموظف الجديد في السحابة", "error");
    } finally {
      setIsSavingEmployee(false);
    }
  };

  // Delete Employee
  const handleDeleteEmployee = async (id: string, name: string) => {
    if (!window.confirm(`هل أنت متأكد من حذف الموظف "${name}"؟`)) return;

    try {
      await deleteDoc(doc(db, `branches/${currentBranchId}/employees`, id));
      setEmployees(prev => prev.filter(e => e.id !== id));
      showToast(`تم حذف الموظف ${name} بنجاح`, "success");
    } catch (err) {
      console.error("Error deleting employee:", err);
      showToast("خطأ أثناء محاولة حذف الموظف", "error");
    }
  };

  // Create Batch/Single Salary Vouchers
  const handleAddVouchers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEmployeeIds.length === 0) {
      showToast("الرجاء تحديد موظف واحد على الأقل لإصدار السندات", "warning");
      return;
    }

    setIsSavingVoucher(true);
    try {
      const newVouchersList: SalaryVoucher[] = [];
      const newExpensesList: any[] = [];
      const timestamp = Date.now();

      for (let i = 0; i < selectedEmployeeIds.length; i++) {
        const empId = selectedEmployeeIds[i];
        const emp = employees.find(e => e.id === empId);
        if (!emp) continue;

        const amountStr = individualAmounts[empId] || emp.baseSalary.toString();
        const amount = parseFloat(amountStr) || emp.baseSalary;
        const notes = individualNotes[empId] || "";

        const vId = 'vouch_' + (timestamp + i);
        const newVoucher: SalaryVoucher = {
          id: vId,
          employeeId: empId,
          employeeName: emp.name,
          month: voucherMonth,
          amount: amount,
          signature: voucherSignature || "", // fully optional
          createdAt: timestamp + i,
          createdBy: userProfile?.email || 'صرف يدوي',
          branchId: currentBranchId
        };

        if (notes.trim()) {
          newVoucher.notes = notes.trim();
        }

        // 1. Save voucher to Firebase
        await setDoc(doc(db, `branches/${currentBranchId}/salary_vouchers`, vId), newVoucher);
        newVouchersList.push(newVoucher);

        // 2. Add to Expenses list if checked
        if (recordInExpenses) {
          const expenseName = `صرف راتب شهر ${voucherMonth} للموظف/ ${emp.name}`;
          const expenseId = 'salary_exp_' + (timestamp + i);
          newExpensesList.push({
            id: expenseId,
            name: expenseName,
            amount: amount,
            showInSummary: true,
            createdAt: timestamp + i
          });
        }
      }

      setVouchers(prev => [...newVouchersList, ...prev]);

      // Sync with Expenses context state if required
      if (recordInExpenses && setState && newExpensesList.length > 0) {
        setState((prev: any) => {
          const currentExpenses = prev.expenses || [];
          return {
            ...prev,
            expenses: [...currentExpenses, ...newExpensesList]
          };
        });
        showToast(`تم إصدار وحفظ ${newVouchersList.length} سند راتب بنجاح وتسجيلها بالمصروفات`, "success");
      } else {
        showToast(`تم إصدار وحفظ ${newVouchersList.length} سند راتب بنجاح`, "success");
      }

      // Reset Form fields
      setSelectedEmployeeIds([]);
      setVoucherNotes('');
      setVoucherSignature('');
      setShowAddVoucherModal(false);
    } catch (err) {
      console.error("Error saving salary vouchers:", err);
      showToast("خطأ أثناء حفظ السندات في السحابة", "error");
    } finally {
      setIsSavingVoucher(false);
    }
  };

  // Delete Voucher
  const handleDeleteVoucher = async (id: string, name: string) => {
    if (!window.confirm(`هل أنت متأكد من حذف سند راتب الموظف "${name}"؟`)) return;

    try {
      await deleteDoc(doc(db, `branches/${currentBranchId}/salary_vouchers`, id));
      setVouchers(prev => prev.filter(v => v.id !== id));
      // Remove from batch selection if deleted
      setSelectedVoucherIds(prev => prev.filter(vid => vid !== id));
      
      // Rollback the expense from cash manager if it was recorded in expenses
      if (setState) {
        setState((prev: any) => {
          const currentExpenses = prev.expenses || [];
          const expenseIdToTarget = 'salary_exp_' + id.replace('vouch_', '');
          const filteredExpenses = currentExpenses.filter((e: any) => e.id !== expenseIdToTarget);
          return {
            ...prev,
            expenses: filteredExpenses
          };
        });
        showToast(`تم حذف السند بنجاح وإلغاء قيد الصرف من الخزينة تلقائياً`, "success");
      } else {
        showToast(`تم حذف السند بنجاح`, "success");
      }
    } catch (err) {
      console.error("Error deleting voucher:", err);
      showToast("فشل حذف سند الراتب", "error");
    }
  };

  // Update Voucher
  const handleUpdateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVoucher) return;

    setIsSavingVoucher(true);
    try {
      const updatedVoucher: SalaryVoucher = {
        ...editingVoucher,
        month: editVoucherMonth,
        amount: parseFloat(editVoucherAmount),
        notes: editVoucherNotes.trim() || ""
      };

      await setDoc(doc(db, `branches/${currentBranchId}/salary_vouchers`, editingVoucher.id), updatedVoucher);

      // Update local state
      setVouchers(prev => prev.map(v => v.id === editingVoucher.id ? updatedVoucher : v));

      // Update print preview list if opened
      if (showPrintVouchersModal) {
        setShowPrintVouchersModal(prev => prev ? prev.map(v => v.id === editingVoucher.id ? updatedVoucher : v) : null);
      }

      showToast("تم تحديث سند الصرف بنجاح", "success");
      setEditingVoucher(null);
    } catch (err) {
      console.error("Error updating voucher:", err);
      showToast("فشل تحديث سند الصرف في السحابة", "error");
    } finally {
      setIsSavingVoucher(false);
    }
  };

  // Open multiple receipts print view
  const triggerPrintVouchers = (vouchersList: SalaryVoucher[]) => {
    setShowPrintVouchersModal(vouchersList);
    setTimeout(() => {
      window.print();
    }, 400);
  };

  // Filter vouchers based on search and month
  const filteredVouchers = vouchers.filter(v => {
    const matchesSearch = v.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (v.notes && v.notes.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesMonth = selectedMonthFilter ? v.month === selectedMonthFilter : true;
    return matchesSearch && matchesMonth;
  });

  // Filter employees based on search
  const filteredEmployees = employees.filter(e => 
    e.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (e.title && e.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
    (e.phone && e.phone.includes(searchQuery))
  );

  if (!currentBranchId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] p-8 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm max-w-lg mx-auto my-12 animate-in fade-in" dir="rtl">
        <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/50 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-6">
          <Building2 size={32} />
        </div>
        <h3 className="font-black text-slate-800 dark:text-white text-lg mb-2">تحديد فرع العمل المعتمد</h3>
        <p className="text-sm text-slate-400 text-center mb-6 leading-relaxed">
          الرجاء تحديد فرع الشركة أو المؤسسة المعتمد أولاً للبدء في استعراض وإصدار وتوقيع سندات الرواتب ومستحقات الموظفين.
        </p>
        
        {branches && branches.length > 0 ? (
          <div className="w-full space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">اختر الفرع للاتصال بقاعدة البيانات *</label>
              <select
                onChange={(e) => {
                  if (onBranchChange && e.target.value) {
                    onBranchChange(e.target.value);
                  }
                }}
                className="w-full text-right bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer"
              >
                <option value="">-- اختر فرع المؤسسة --</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.companyName ? `${b.companyName} - ${b.name}` : b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <div className="text-center p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 rounded-xl text-amber-700 dark:text-amber-300 text-xs leading-relaxed font-semibold">
            لا تملك صلاحية على أي فرع أو لم يتم تسجيل فروع بعد. يرجى مراجعة الإدارة أو لوحة التحكم لإعداد الفروع المعتمدة.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* 1. Header Bar with Tabs & Actions */}
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4 bg-white dark:bg-slate-900 p-4 rounded-none border border-slate-200 dark:border-slate-800 shadow-none print:hidden" dir="rtl">
        
        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 w-full md:w-auto overflow-x-auto gap-0 bg-transparent">
          <button
            onClick={() => { setSubTab('vouchers'); setSearchQuery(''); }}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2 -mb-[1px] cursor-pointer ${
              subTab === 'vouchers' 
                ? 'border-brand-500 text-brand-500 bg-slate-50 dark:bg-slate-800/40' 
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50/50 dark:hover:bg-slate-850/50'
            }`}
          >
            <FileText size={16} />
            <span>سندات استلام الرواتب</span>
            <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs px-2 py-0.5 font-bold font-mono">
              {vouchers.length}
            </span>
          </button>
          
          <button
            onClick={() => { setSubTab('employees'); setSearchQuery(''); }}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-colors border-b-2 -mb-[1px] cursor-pointer ${
              subTab === 'employees' 
                ? 'border-brand-500 text-brand-500 bg-slate-50 dark:bg-slate-800/40' 
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50/50 dark:hover:bg-slate-850/50'
            }`}
          >
            <User size={16} />
            <span>إدارة الموظفين</span>
            <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs px-2 py-0.5 font-bold font-mono">
              {employees.length}
            </span>
          </button>
        </div>

        {/* Create/Action Buttons */}
        <div className="flex gap-2">
          {subTab === 'vouchers' ? (
            <button
              onClick={() => {
                if (employees.length === 0) {
                  showToast("الرجاء إضافة موظف واحد على الأقل قبل إصدار سند", "warning");
                  setSubTab('employees');
                  setEditingEmployeeId(null);
                  setEmpName('');
                  setEmpTitle('');
                  setEmpSalary('');
                  setEmpPhone('');
                  setShowAddEmployeeModal(true);
                } else {
                  setShowAddVoucherModal(true);
                }
              }}
              className="btn-primary flex items-center gap-2 bg-brand-500 hover:bg-brand-600 active:bg-brand-700 text-white py-2.5 px-5 rounded-none text-sm transition-none shadow-none cursor-pointer"
            >
              <PlusCircle size={18} />
              إصدار سند راتب جديد
            </button>
          ) : (
            <button
              onClick={() => {
                setEditingEmployeeId(null);
                setEmpName('');
                setEmpTitle('');
                setEmpSalary('');
                setEmpPhone('');
                setShowAddEmployeeModal(true);
              }}
              className="btn-success flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white py-2.5 px-5 rounded-none text-sm transition-none shadow-none cursor-pointer"
            >
              <Plus size={18} />
              إضافة موظف جديد
            </button>
          )}
        </div>
      </div>

      {/* 2. Filters & Search */}
      <div className="flex flex-col sm:flex-row gap-3 bg-white dark:bg-slate-900 p-4 rounded-none border border-slate-200 dark:border-slate-800 shadow-none print:hidden" dir="rtl">
        <div className="flex-1 relative">
          <Search size={18} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={subTab === 'vouchers' ? "البحث باسم الموظف أو رقم السند..." : "البحث في أسماء ومسميات الموظفين..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-11 pl-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none text-sm focus:ring-2 focus:ring-brand-500 outline-none"
          />
        </div>
        
        {subTab === 'vouchers' && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 whitespace-nowrap">تصفية بالشهر:</span>
            <input
              type="month"
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none text-sm p-2 text-right focus:ring-2 focus:ring-brand-500 outline-none"
            />
            {selectedMonthFilter && (
              <button 
                onClick={() => setSelectedMonthFilter('')}
                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-none cursor-pointer"
                title="مسح الفلتر"
              >
                <X size={16} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. Main content listing */}
      <div className="print:hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
            <p className="text-slate-500 mt-4 text-sm font-bold">جاري تحميل البيانات...</p>
          </div>
        ) : subTab === 'vouchers' ? (
          filteredVouchers.length === 0 ? (
            <div className="text-center p-12 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 shadow-xs flex flex-col items-center justify-center" dir="rtl">
              <div className="w-16 h-16 bg-slate-100 dark:bg-slate-900 rounded-full flex items-center justify-center text-slate-400 mb-4">
                <FileText size={32} />
              </div>
              <h3 className="font-extrabold text-slate-700 dark:text-slate-200 text-base mb-1">لا توجد سندات صرف رواتب</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                {searchQuery || selectedMonthFilter ? "لم يعثر البحث على نتائج مطابقة لخيارات الفلترة المستخدمة." : "لم يتم إصدار أي سندات استلام رواتب للموظفين بهذا الفرع بعد."}
              </p>
            </div>
          ) : (
            <div dir="rtl" className="space-y-4">
              {/* Batch Actions Bar */}
              {selectedVoucherIds.length > 0 && (
                <div className="bg-indigo-50 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-900 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-center gap-3 shadow-xs animate-in slide-in-from-top-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                      {selectedVoucherIds.length}
                    </div>
                    <span className="text-sm font-extrabold text-indigo-900 dark:text-indigo-200">
                      سندات رواتب موظفين محددة وجاهزة للمعاينة والطباعة المجمّعة
                    </span>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => {
                        const selectedVouchers = vouchers.filter(v => selectedVoucherIds.includes(v.id));
                        triggerPrintVouchers(selectedVouchers);
                      }}
                      className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-lg text-xs font-black shadow-xs transition-all"
                    >
                      <Printer size={15} />
                      معاينة وطباعة المحددة مجمّعاً
                    </button>
                    <button
                      onClick={() => setSelectedVoucherIds([])}
                      className="px-3 py-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg text-xs text-slate-500 font-bold"
                    >
                      إلغاء التحديد ({selectedVoucherIds.length})
                    </button>
                  </div>
                </div>
              )}

              {/* Grid of Vouchers */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredVouchers.map((voucher) => {
                  const isVoucherSelected = selectedVoucherIds.includes(voucher.id);
                  return (
                    <div 
                      key={voucher.id} 
                      className={`bg-white dark:bg-slate-900 rounded-none border transition-colors p-5 flex flex-col justify-between relative ${
                        isVoucherSelected 
                          ? 'border-brand-500 ring-2 ring-brand-500/10 bg-brand-50/20 dark:bg-brand-950/10' 
                          : 'border-slate-200 dark:border-slate-800 shadow-none hover:border-slate-400'
                      }`}
                    >
                      <div>
                        {/* Checkbox selector for print batch */}
                        <div className="absolute top-4 left-4">
                          <button
                            onClick={() => {
                              if (isVoucherSelected) {
                                setSelectedVoucherIds(prev => prev.filter(id => id !== voucher.id));
                              } else {
                                setSelectedVoucherIds(prev => [...prev, voucher.id]);
                              }
                            }}
                            className={`w-5 h-5 rounded-none flex items-center justify-center border cursor-pointer transition-all ${
                              isVoucherSelected
                                ? 'bg-brand-500 border-brand-500 text-white'
                                : 'border-slate-300 dark:border-slate-700 hover:border-brand-500 bg-white dark:bg-slate-950 text-transparent'
                            }`}
                          >
                            <Check size={14} className="stroke-[3]" />
                          </button>
                        </div>

                        {/* Voucher Top Header */}
                        <div className="flex justify-between items-start mb-3 pb-3 border-b border-slate-100 dark:border-slate-800 pl-8">
                          <div>
                            <span className="inline-block text-[10px] font-mono font-bold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-none mb-1">
                              سند رقم: {voucher.id.replace('vouch_', '')}
                            </span>
                            <h4 className="font-extrabold text-slate-800 dark:text-slate-200 text-base flex items-center gap-1.5">
                              <User size={16} className="text-slate-400" />
                              {voucher.employeeName}
                            </h4>
                          </div>
                          <div className="text-left">
                            <span className="text-xs font-mono font-bold text-slate-400 block">
                              {new Date(voucher.createdAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'numeric', day: 'numeric' })}
                            </span>
                          </div>
                        </div>

                        {/* Voucher Metrics */}
                        <div className="grid grid-cols-2 gap-4 my-3.5 bg-slate-50 dark:bg-slate-950/40 p-3 rounded-none border border-slate-150 dark:border-slate-800">
                          <div>
                            <span className="block text-[11px] text-slate-400 font-bold mb-0.5">شهر الاستحقاق</span>
                            <span className="text-sm font-extrabold text-brand-600 dark:text-brand-400 flex items-center gap-1">
                              <CalendarDays size={14} />
                              {voucher.month}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] text-slate-400 font-bold mb-0.5">المبلغ المستلم</span>
                            <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <Wallet size={14} />
                              {formatNum(voucher.amount)} ر.س
                            </span>
                          </div>
                        </div>

                        {/* Notes */}
                        {voucher.notes && (
                          <div className="mb-4 text-xs text-slate-500 bg-slate-50 dark:bg-slate-950/20 p-2.5 rounded-none border border-slate-150 dark:border-slate-800">
                            <span className="font-bold block text-slate-600 dark:text-slate-400 mb-0.5">ملاحظات:</span>
                            {voucher.notes}
                          </div>
                        )}

                        {/* Signature Preview */}
                        <div className="mt-4 border border-dashed border-slate-200 dark:border-slate-800 rounded-none p-2 bg-slate-50 dark:bg-slate-950/30 flex flex-col items-center">
                          <span className="text-[10px] text-slate-400 font-bold mb-1">إمضاء الموظف المقفل بالسند</span>
                          {voucher.signature ? (
                            <img 
                              src={voucher.signature} 
                              alt="توقيع الموظف" 
                              className="max-h-[70px] max-w-full object-contain mix-blend-multiply dark:mix-blend-normal brightness-90 bg-white rounded-none p-1 border border-slate-200"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <span className="text-xs text-slate-400 italic py-2">لا توجد بصمة توقيع - توقيع ورقي</span>
                          )}
                        </div>
                      </div>

                      {/* Actions footer */}
                      <div className="flex gap-1.5 border-t border-slate-100 dark:border-slate-800 mt-4 pt-3">
                        <button
                          onClick={() => triggerPrintVouchers([voucher])}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-50 hover:bg-brand-50 text-slate-700 hover:text-brand-600 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 rounded-none text-xs font-medium border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
                        >
                          <Printer size={14} />
                          طباعة السند
                        </button>
                        <button
                          onClick={() => {
                            setEditingVoucher(voucher);
                            setEditVoucherMonth(voucher.month);
                            setEditVoucherAmount(voucher.amount.toString());
                            setEditVoucherNotes(voucher.notes || '');
                          }}
                          className="p-2 text-amber-600 hover:text-white hover:bg-amber-600 dark:hover:bg-amber-950/40 rounded-none border border-amber-200 dark:border-amber-900 transition-colors cursor-pointer"
                          title="تعديل السند"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteVoucher(voucher.id, voucher.employeeName)}
                          className="p-2 text-rose-600 hover:text-white hover:bg-rose-600 dark:hover:bg-rose-950/40 rounded-none border border-rose-200 dark:border-rose-900 transition-colors cursor-pointer"
                          title="حذف السند"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ) : (
          filteredEmployees.length === 0 ? (
            <div className="text-center p-12 bg-white dark:bg-slate-900 rounded-none border border-slate-200 dark:border-slate-800 shadow-none flex flex-col items-center justify-center" dir="rtl">
              <div className="w-16 h-16 bg-slate-100 dark:bg-slate-950 rounded-none border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-400 mb-4">
                <User size={32} />
              </div>
              <h3 className="font-extrabold text-slate-700 dark:text-slate-200 text-base mb-1">قائمة الموظفين فارغة</h3>
              <p className="text-xs text-slate-400 max-w-sm">
                {searchQuery ? "لم يعثر البحث على أي موظفين مطابقين للبحث الحالي." : "لم يتم تسجيل أي موظفين في هذا الفرع بعد. يمكنك إضافة موظفيك بضغطة زر لبدء صرف المستحقات."}
              </p>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-none border border-slate-200 dark:border-slate-800 shadow-none overflow-hidden" dir="rtl">
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-850">
                      <th className="py-3 px-4 font-bold text-slate-600 dark:text-slate-300">اسم الموظف</th>
                      <th className="py-3 px-4 font-bold text-slate-600 dark:text-slate-300">المسمى الوظيفي / القسم</th>
                      <th className="py-3 px-4 font-bold text-slate-600 dark:text-slate-300">الراتب الأساسي الشهري</th>
                      <th className="py-3 px-4 font-bold text-slate-600 dark:text-slate-300">رقم الجوال</th>
                      <th className="py-3 px-4 font-bold text-slate-600 dark:text-slate-300 text-center">أكشن</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmployees.map((emp) => (
                      <tr key={emp.id} className="border-b border-slate-100 dark:border-slate-850 hover:bg-slate-50/50 dark:hover:bg-slate-900/30 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-none border border-brand-200 dark:border-brand-900 bg-brand-50/50 dark:bg-brand-950/50 flex items-center justify-center text-brand-600 dark:text-brand-400 font-bold text-xs">
                              {emp.name.charAt(0)}
                            </div>
                            <span className="font-bold text-slate-800 dark:text-slate-100">{emp.name}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                          {emp.title || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatNum(emp.baseSalary)} ر.س
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400 font-mono">
                          {emp.phone || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setEditingEmployeeId(emp.id);
                                setEmpName(emp.name);
                                setEmpTitle(emp.title || '');
                                setEmpSalary(emp.baseSalary.toString());
                                setEmpPhone(emp.phone || '');
                                setShowAddEmployeeModal(true);
                              }}
                              className="p-1.5 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-950/40 rounded-none text-slate-400 transition-colors border border-transparent hover:border-amber-200 cursor-pointer"
                              title="تعديل بيانات الموظف"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                              className="p-1.5 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 rounded-none text-slate-400 transition-colors border border-transparent hover:border-rose-200 cursor-pointer"
                              title="حذف الموظف"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}
      </div>

      {/* 4. Modal: Add Employee */}
      {showAddEmployeeModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden" dir="rtl">
          <div className="bg-white dark:bg-slate-900 rounded-none w-full max-w-md border border-slate-250 dark:border-slate-800 shadow-none overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="flex justify-between items-center p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <h3 className="font-extrabold text-slate-850 dark:text-white text-base">
                {editingEmployeeId ? "تعديل بيانات الموظف" : "إضافة موظف جديد للنظام"}
              </h3>
              <button 
                onClick={() => {
                  setEditingEmployeeId(null);
                  setShowAddEmployeeModal(false);
                }}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-none text-slate-400 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddEmployee} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">اسم الموظف الثلاثي *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد عبد الله الشمري"
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  className="w-full text-right"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">المسمى الوظيفي / القسم</label>
                <input
                  type="text"
                  placeholder="مثال: كاشير، محاسب، موظف مبيعات"
                  value={empTitle}
                  onChange={(e) => setEmpTitle(e.target.value)}
                  className="w-full text-right"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">الراتب الأساسي (ر.س) *</label>
                  <input
                    type="number"
                    required
                    placeholder="5000"
                    value={empSalary}
                    onChange={(e) => setEmpSalary(e.target.value)}
                    className="w-full text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">رقم الجوال</label>
                  <input
                    type="text"
                    placeholder="05xxxxxxx"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    className="w-full text-right font-mono"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-4 border-t border-slate-100 dark:border-slate-800 mt-5">
                <button
                  type="submit"
                  disabled={isSavingEmployee}
                  className="flex-1 btn-success font-medium text-sm bg-emerald-600 py-2.5 rounded-none text-white cursor-pointer"
                >
                  {isSavingEmployee ? "جاري الحفظ..." : (editingEmployeeId ? "تحديث بيانات الموظف" : "حفظ الموظف الجديد")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingEmployeeId(null);
                    setShowAddEmployeeModal(false);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-950 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-none text-sm transition-colors font-medium cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. Modal: Add Salary Voucher & Sign */}
      {showAddVoucherModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 print:hidden overflow-y-auto" dir="rtl">
          <div className="bg-white dark:bg-slate-900 rounded-none w-full max-w-2xl border border-slate-250 dark:border-slate-800 shadow-none overflow-hidden animate-in fade-in zoom-in duration-150 my-8">
            <div className="flex justify-between items-center p-5 border-b border-slate-150 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <h3 className="font-extrabold text-slate-850 dark:text-white text-base">إصدار وتوقيع سندات استلام الرواتب</h3>
              <button 
                onClick={() => setShowAddVoucherModal(false)}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-none text-slate-400 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddVouchers} className="p-5 space-y-4">
              
              {/* Month Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">شهر استحقاق الراتب للكل *</label>
                <input
                  type="month"
                  required
                  value={voucherMonth}
                  onChange={(e) => setVoucherMonth(e.target.value)}
                  className="w-full text-right"
                />
              </div>

              {/* Employee Checklist Selection */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold text-slate-500 dark:text-slate-300">حدد الموظفين المستحقين للصرف *</label>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedEmployeeIds.length === employees.length) {
                        setSelectedEmployeeIds([]);
                      } else {
                        setSelectedEmployeeIds(employees.map(e => e.id));
                      }
                    }}
                    className="text-xs text-brand-600 hover:text-brand-800 dark:text-brand-400 dark:hover:text-brand-300 font-bold bg-brand-50/50 dark:bg-brand-950/40 px-2.5 py-1 rounded-none border border-brand-200 dark:border-brand-900 cursor-pointer"
                  >
                    {selectedEmployeeIds.length === employees.length ? "إلغاء تحديد الكل" : "تحديد جميع الموظفين"}
                  </button>
                </div>
                
                <div className="border border-slate-200 dark:border-slate-800 rounded-none overflow-hidden bg-slate-50 dark:bg-slate-950 max-h-[180px] overflow-y-auto p-2.5 space-y-2">
                  {employees.map(emp => {
                    const isChecked = selectedEmployeeIds.includes(emp.id);
                    return (
                      <div 
                        key={emp.id} 
                        onClick={() => {
                          if (isChecked) {
                            setSelectedEmployeeIds(prev => prev.filter(id => id !== emp.id));
                          } else {
                            setSelectedEmployeeIds(prev => [...prev, emp.id]);
                          }
                        }}
                        className={`flex items-center justify-between p-2.5 rounded-none cursor-pointer transition-colors border ${
                          isChecked 
                            ? 'bg-brand-50/50 dark:bg-brand-950/20 border-brand-300 dark:border-brand-800' 
                            : 'bg-white dark:bg-slate-900 border-slate-150 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}} // handled by click container
                            className="rounded-none text-brand-500 border-slate-300 dark:border-slate-700 focus:ring-brand-500"
                          />
                          <div>
                            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 block">{emp.name}</span>
                            <span className="text-[10px] text-slate-400 block">{emp.title || 'موظف'}</span>
                          </div>
                        </div>
                        <div className="text-left">
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block">{formatNum(emp.baseSalary)} ر.س</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Individual Details adjustments */}
              {selectedEmployeeIds.length > 0 && (
                <div className="space-y-3 pt-2.5 border-t border-slate-150 dark:border-slate-800">
                  <span className="block text-xs font-black text-slate-600 dark:text-slate-300">تفاصيل وضبط المبالغ الفردية للموظفين المحددين:</span>
                  <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                    {selectedEmployeeIds.map(empId => {
                      const emp = employees.find(e => e.id === empId);
                      if (!emp) return null;
                      return (
                        <div key={emp.id} className="bg-slate-50 dark:bg-slate-900/30 p-3 rounded-none border border-slate-200 dark:border-slate-800 flex flex-col gap-2.5">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">{emp.name}</span>
                            <span className="text-[10px] bg-slate-200/80 dark:bg-slate-800/80 px-2.5 py-0.5 rounded-none font-bold text-slate-500">الأساسي: {formatNum(emp.baseSalary)} ر.س</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1">المبلغ الفعلي المستلم (ر.س) *</label>
                              <input
                                type="number"
                                required
                                value={individualAmounts[emp.id] ?? emp.baseSalary.toString()}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setIndividualAmounts(prev => ({ ...prev, [emp.id]: val }));
                                }}
                                className="w-full text-xs text-right font-mono p-2"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-400 mb-1">ملاحظات / بدلات / استقطاعات</label>
                              <input
                                type="text"
                                placeholder="مثال: إضافة بدل عمل إضافي..."
                                value={individualNotes[emp.id] ?? ""}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setIndividualNotes(prev => ({ ...prev, [emp.id]: val }));
                                }}
                                className="w-full text-xs text-right p-2"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Signature Canvas (Optional) */}
              <div className="border-t border-slate-150 dark:border-slate-800 pt-4 mt-2">
                <div className="flex justify-between items-center mb-1">
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">توقيع الموظف المستلم (رقمي - اختياري)</label>
                  {voucherSignature ? (
                    <span className="text-[10px] text-emerald-600 font-extrabold flex items-center gap-0.5">
                      ✓ تم إدراج التوقيع
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">يمكن التوقيع يدوياً على الورقة</span>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 mb-3">إذا تركت التوقيع فارغاً، فسيظهر السند جاهزاً للتوقيع والتبصيم اليدوي بخط اليد عند الطباعة.</p>
                <SignaturePad 
                  value={voucherSignature}
                  onSave={(img) => setVoucherSignature(img)}
                  onClear={() => setVoucherSignature('')}
                />
              </div>

              {/* Automatic Double Entry option */}
              <div className="bg-brand-50/40 dark:bg-brand-950/20 p-3.5 rounded-none border border-brand-200 dark:border-brand-900 flex items-start gap-2.5">
                <input
                  type="checkbox"
                  id="record_expenses_cb"
                  checked={recordInExpenses}
                  onChange={(e) => setRecordInExpenses(e.target.checked)}
                  className="w-5 h-5 rounded-none accent-brand-500 cursor-pointer mt-0.5"
                />
                <label htmlFor="record_expenses_cb" className="cursor-pointer">
                  <span className="block text-xs font-extrabold text-brand-900 dark:text-brand-200">تسجيل مبالغ السندات تلقائياً في بند المصروفات لليوم</span>
                  <span className="block text-[11px] text-brand-600 dark:text-brand-400 mt-0.5">عند تفعيل هذا الخيار، سيقوم النظام تلقائياً بإدراج مبالغ السندات المعتمدة كمسحوبات مصروفات رواتب لضمان الحسابات الصحيحة لخزينة الصندوق.</span>
                </label>
              </div>

              <div className="flex gap-2 pt-4 border-t border-slate-150 dark:border-slate-800 mt-5">
                <button
                  type="submit"
                  disabled={isSavingVoucher || selectedEmployeeIds.length === 0}
                  className="flex-1 btn-primary font-medium text-sm bg-brand-500 py-2.5 rounded-none text-white disabled:opacity-50 cursor-pointer"
                >
                  {isSavingVoucher ? "جاري إصدار وحفظ السندات..." : `تأكيد وحفظ السندات المحددة (${selectedEmployeeIds.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddVoucherModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-950 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-none text-sm transition-colors font-medium cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. On-Screen Voucher Preview & Printable Layout */}
      {showPrintVouchersModal && showPrintVouchersModal.length > 0 && (
        <>
          {/* On-Screen Interactive Preview Modal */}
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-start p-4 md:p-8 z-[100] overflow-y-auto print:hidden animate-in fade-in duration-150" dir="rtl">
            
            {/* Toolbar at top of preview */}
            <div className="w-full max-w-3xl flex justify-between items-center bg-slate-900 text-white px-5 py-3.5 rounded-none shadow-none border-b border-slate-800">
              <div className="flex items-center gap-2">
                <FileText size={20} className="text-brand-400" />
                <span className="font-extrabold text-sm md:text-base">معاينة سندات استلام الرواتب ({showPrintVouchersModal.length})</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-medium rounded-none transition-colors cursor-pointer"
                >
                  <Printer size={15} />
                  طباعة الكل الآن
                </button>
                <button
                  onClick={() => setShowPrintVouchersModal(null)}
                  className="p-1.5 hover:bg-white/10 rounded-none text-slate-400 hover:text-white transition-colors cursor-pointer"
                  title="إغلاق المعاينة"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Paper Sheet Preview Containers */}
            <div className="w-full max-w-3xl space-y-6 overflow-hidden bg-slate-100 dark:bg-slate-950 p-4 md:p-6 rounded-none border-x border-b border-slate-250 dark:border-slate-800 shadow-none">
              {showPrintVouchersModal.map((voucher, idx) => (
                <div key={voucher.id} className="bg-white text-slate-900 p-6 md:p-10 rounded-none border border-slate-300 shadow-none">
                  {/* Edit bar at top of paper container on-screen */}
                  <div className="flex justify-between items-center mb-3 pb-2 border-b border-dashed border-slate-200 print:hidden">
                    <span className="text-xs text-slate-400 font-bold">سند رقم: {voucher.id.replace('vouch_', '')}</span>
                    <button
                      onClick={() => {
                        setEditingVoucher(voucher);
                        setEditVoucherMonth(voucher.month);
                        setEditVoucherAmount(voucher.amount.toString());
                        setEditVoucherNotes(voucher.notes || '');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 text-xs font-bold rounded-none transition-colors shadow-none cursor-pointer"
                    >
                      <Edit size={13} />
                      تعديل بيانات وملاحظات السند قبل الطباعة
                    </button>
                  </div>

                  <div className="border-2 border-slate-800 p-6 md:p-8 rounded-none relative bg-white min-h-[460px] flex flex-col justify-between">
                    <div>
                      {/* Receipt Header */}
                      <div className="flex justify-between items-center border-b-2 border-slate-800 pb-5 mb-6">
                        <div className="flex items-center gap-3">
                          {showPrintLogo && printLogoUrl && (
                            <img 
                              src={printLogoUrl} 
                              alt="شعار الشركة" 
                              className="h-14 object-contain max-w-[140px]" 
                              referrerPolicy="no-referrer"
                            />
                          )}
                          <div>
                            <h2 className="text-lg md:text-xl font-black text-slate-900">{companyName}</h2>
                            <span className="text-[11px] text-slate-500 font-bold block">
                              {activeBranch ? `فرع: ${activeBranch.name}` : ""}
                            </span>
                          </div>
                        </div>
                        <div className="text-left font-mono text-xs md:text-sm space-y-1 text-slate-700">
                          <div className="font-extrabold text-base text-slate-900">سند استلام راتب</div>
                          <div>الرقم: <span className="font-bold text-slate-900">{voucher.id.replace('vouch_', '')}</span></div>
                          <div>التاريخ: <span className="font-bold text-slate-900">{new Date(voucher.createdAt).toLocaleDateString('ar-EG')}</span></div>
                        </div>
                      </div>

                      {/* Title */}
                      <div className="text-center my-6">
                        <h1 className="text-xl md:text-2xl font-black text-slate-900 underline underline-offset-8">سند استلام راتب ومستحقات</h1>
                      </div>

                      {/* Content Body */}
                      <div className="space-y-4 text-sm md:text-base leading-relaxed mt-6">
                        <p className="text-slate-700">
                          أقرّ أنا الموظف المذكور أدناه بأنني استلمت من إدارة <span className="font-bold text-slate-950">{companyName}</span> راتبي ومستحقاتي كاملةً عن شهر الاستحقاق المحدد أدناه، وذلك دون أي تحفظات أو مطالبات أخرى تجاه المؤسسة:
                        </p>

                        {/* Styled Table for structured info */}
                        <table className="w-full text-right border-collapse border-2 border-slate-800 my-6">
                          <tbody>
                            <tr className="border-b-2 border-slate-800">
                              <td className="p-3 bg-slate-50 font-extrabold border-l-2 border-slate-800 w-[180px] text-slate-700 text-xs md:text-sm">اسم الموظف المستلم:</td>
                              <td className="p-3 font-black text-slate-900 text-sm md:text-base">{voucher.employeeName}</td>
                            </tr>
                            <tr className="border-b-2 border-slate-800">
                              <td className="p-3 bg-slate-50 font-extrabold border-l-2 border-slate-800 text-slate-700 text-xs md:text-sm">شهر الاستحقاق:</td>
                              <td className="p-3 font-bold font-mono text-brand-700 text-sm md:text-base">{voucher.month}</td>
                            </tr>
                            <tr className="border-b-2 border-slate-800">
                              <td className="p-3 bg-slate-50 font-extrabold border-l-2 border-slate-800 text-slate-700 text-xs md:text-sm">المبلغ المستلم:</td>
                              <td className="p-3 font-black text-lg md:text-xl text-emerald-700">
                                {formatNum(voucher.amount)} ر.س 
                                <span className="text-xs font-normal text-slate-500 mr-2">
                                  (فقط وقدره {voucher.amount} ريالاً سعودياً لا غير)
                                </span>
                              </td>
                            </tr>
                            {voucher.notes && (
                              <tr>
                                <td className="p-3 bg-slate-50 font-extrabold border-l-2 border-slate-800 text-slate-700 text-xs md:text-sm">ملاحظات / بدلات:</td>
                                <td className="p-3 text-xs md:text-sm text-slate-800 whitespace-pre-wrap">{voucher.notes}</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Signature Area */}
                    <div className="grid grid-cols-2 gap-4 md:gap-8 pt-6 mt-8 border-t-2 border-slate-800">
                      <div className="flex flex-col items-center">
                        <span className="font-bold text-slate-700 mb-2 text-xs md:text-sm">توقيع الموظف المقرّ بالاستلام:</span>
                        <div className="border border-slate-400 p-2 rounded-none bg-white w-full max-w-[240px] h-[90px] flex items-center justify-center">
                          {voucher.signature ? (
                            <img 
                              src={voucher.signature} 
                              alt="التوقيع" 
                              className="max-h-[75px] object-contain mix-blend-multiply" 
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-slate-300">
                              <span className="text-[10px] italic">توقيع يدوي للموظف</span>
                              <span className="text-[9px] text-slate-400 mt-1">........................................</span>
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1">
                          {voucher.signature 
                            ? `تاريخ التوقيع الإلكتروني: ${new Date(voucher.createdAt).toLocaleString('ar-EG')}` 
                            : 'توقيع حي ورقي عند تسليم المستحقات'}
                        </span>
                      </div>
                      <div className="flex flex-col items-center justify-between">
                        <span className="font-bold text-slate-700 mb-2 text-xs md:text-sm">إمضاء واعتماد المحاسب / المدير:</span>
                        <div className="border border-slate-400 p-2 rounded-none bg-white w-full max-w-[240px] h-[90px] flex items-center justify-center">
                          <span className="text-xs text-slate-300 italic">ختم وتوقيع الإدارة</span>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1">صادر عن مستخدم: {voucher.createdBy}</span>
                      </div>
                    </div>

                    {/* Print Footer Page */}
                    <div className="text-center text-[10px] text-slate-400 mt-8 font-semibold">
                      سند رسمي معتمد • REZORA • صفحة {idx + 1} من {showPrintVouchersModal.length}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Back button at the bottom for scroll comfort */}
            <div className="mt-4 mb-8">
              <button
                onClick={() => setShowPrintVouchersModal(null)}
                className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-none transition-colors cursor-pointer"
              >
                إغلاق المعاينة والرجوع للرئيسية
              </button>
            </div>
          </div>

          {/* Pure printable layout (Hidden on screen, shown strictly on print) */}
          <div id="vouchers-bulk-print-overlay" className="hidden print:block absolute top-0 left-0 right-0 bg-white text-black z-[1000] p-6 font-sans" dir="rtl">
            {showPrintVouchersModal.map((voucher, idx) => (
              <div 
                key={voucher.id} 
                className="max-w-3xl mx-auto border-2 border-slate-800 p-8 rounded-none relative bg-white min-h-[500px] flex flex-col justify-between"
                style={{ 
                  pageBreakAfter: idx < showPrintVouchersModal.length - 1 ? 'always' : 'auto',
                  marginTop: idx > 0 ? '4rem' : '0'
                }}
              >
                <div>
                  {/* Receipt Header */}
                  <div className="flex justify-between items-center border-b-2 border-slate-800 pb-5 mb-6">
                    <div className="flex items-center gap-3">
                      {showPrintLogo && printLogoUrl && (
                        <img 
                          src={printLogoUrl} 
                          alt="شعار الشركة" 
                          className="h-14 object-contain" 
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div>
                        <h2 className="text-xl font-black">{companyName}</h2>
                        <span className="text-xs text-slate-500">
                          {activeBranch ? `فرع: ${activeBranch.name}` : ""}
                        </span>
                      </div>
                    </div>
                    <div className="text-left font-mono text-sm space-y-1">
                      <div className="font-extrabold text-base">سند استلام راتب</div>
                      <div>الرقم: {voucher.id.replace('vouch_', '')}</div>
                      <div>التاريخ: {new Date(voucher.createdAt).toLocaleDateString('ar-EG')}</div>
                    </div>
                  </div>

                  {/* Title */}
                  <div className="text-center my-6">
                    <h1 className="text-2xl font-black underline underline-offset-8">سند استلام راتب ومستحقات</h1>
                  </div>

                  {/* Content Body */}
                  <div className="space-y-6 text-base leading-relaxed mt-8">
                    <p>
                      أقرّ أنا الموظف المذكور أدناه بأنني استلمت من إدارة <span className="font-bold">{companyName}</span> راتبي ومستحقاتي كاملةً عن شهر الاستحقاق المحدد أدناه، وذلك دون أي تحفظات أو مطالبات أخرى تجاه المؤسسة:
                    </p>

                    {/* Styled Table for structured info */}
                    <table className="w-full text-right border-collapse border-2 border-slate-800 my-6">
                      <tbody>
                        <tr className="border-b-2 border-slate-800">
                          <td className="p-3 bg-slate-100 font-bold border-l-2 border-slate-800 w-[180px]">اسم الموظف المستلم:</td>
                          <td className="p-3 font-extrabold text-lg">{voucher.employeeName}</td>
                        </tr>
                        <tr className="border-b-2 border-slate-800">
                          <td className="p-3 bg-slate-100 font-bold border-l-2 border-slate-800">شهر الاستحقاق:</td>
                          <td className="p-3 font-bold font-mono text-indigo-700">{voucher.month}</td>
                        </tr>
                        <tr className="border-b-2 border-slate-800">
                          <td className="p-3 bg-slate-100 font-bold border-l-2 border-slate-800">المبلغ المستلم:</td>
                          <td className="p-3 font-black text-xl text-emerald-700">
                            {formatNum(voucher.amount)} ر.س 
                            <span className="text-xs font-normal text-slate-500 mr-2">
                              (فقط وقدره {voucher.amount} ريالاً سعودياً لا غير)
                            </span>
                          </td>
                        </tr>
                        {voucher.notes && (
                          <tr>
                            <td className="p-3 bg-slate-100 font-bold border-l-2 border-slate-800">ملاحظات / بدلات:</td>
                            <td className="p-3 text-sm">{voucher.notes}</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Signature Area */}
                <div className="grid grid-cols-2 gap-8 pt-8 mt-12 border-t-2 border-slate-800">
                  <div className="flex flex-col items-center">
                    <span className="font-bold text-slate-700 mb-3 text-sm">توقيع الموظف المقرّ بالاستلام:</span>
                    <div className="border border-slate-400 p-2 rounded bg-white w-full max-w-[240px] h-[100px] flex items-center justify-center">
                      {voucher.signature ? (
                        <img 
                          src={voucher.signature} 
                          alt="التوقيع" 
                          className="max-h-[85px] object-contain mix-blend-multiply" 
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-slate-300">
                          <span className="text-[10px] italic">توقيع يدوي للموظف</span>
                          <span className="text-[9px] text-slate-400 mt-2">........................................</span>
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1">
                      {voucher.signature 
                        ? `تاريخ التوقيع الإلكتروني: ${new Date(voucher.createdAt).toLocaleString('ar-EG')}` 
                        : 'توقيع حي ورقي عند تسليم المستحقات'}
                    </span>
                  </div>
                  <div className="flex flex-col items-center justify-between">
                    <span className="font-bold text-slate-700 mb-3 text-sm">إمضاء واعتماد المحاسب / المدير:</span>
                    <div className="border border-slate-400 p-2 rounded bg-white w-full max-w-[240px] h-[100px] flex items-center justify-center">
                      <span className="text-xs text-slate-300 italic">ختم وتوقيع الإدارة</span>
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1">صادر عن مستخدم: {voucher.createdBy}</span>
                  </div>
                </div>

                {/* Print Footer Page */}
                <div className="text-center text-[10px] text-slate-400 mt-10 font-semibold">
                  سند رسمي معتمد • REZORA • صفحة {idx + 1} من {showPrintVouchersModal.length}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 7. Modal: Edit Voucher Details */}
      {editingVoucher && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 z-[200] print:hidden" dir="rtl">
          <div className="bg-white dark:bg-slate-900 rounded-none w-full max-w-md border border-slate-250 dark:border-slate-800 shadow-none overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="flex justify-between items-center p-5 border-b border-slate-150 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <h3 className="font-extrabold text-slate-850 dark:text-white text-base flex items-center gap-1.5">
                <Edit size={18} className="text-amber-500" />
                تعديل سند الصرف قبل الطباعة
              </h3>
              <button 
                onClick={() => setEditingVoucher(null)}
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-none text-slate-400 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUpdateVoucher} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">اسم الموظف المستحق</label>
                <input
                  type="text"
                  disabled
                  value={editingVoucher.employeeName}
                  className="w-full text-right bg-slate-50 dark:bg-slate-900 text-slate-500 font-bold border border-slate-200 dark:border-slate-800 rounded-none p-3 text-sm cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">شهر الاستحقاق *</label>
                <input
                  type="month"
                  required
                  value={editVoucherMonth}
                  onChange={(e) => setEditVoucherMonth(e.target.value)}
                  className="w-full text-right bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none p-3 text-sm focus:ring-1 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">المبلغ المستلم (ر.س) *</label>
                <input
                  type="number"
                  required
                  placeholder="5000"
                  value={editVoucherAmount}
                  onChange={(e) => setEditVoucherAmount(e.target.value)}
                  className="w-full text-right font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none p-3 text-sm focus:ring-1 focus:ring-brand-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-300 mb-1.5">ملاحظات / بدلات السند</label>
                <textarea
                  placeholder="مثال: شامل بدل السكن والاتصال..."
                  value={editVoucherNotes}
                  onChange={(e) => setEditVoucherNotes(e.target.value)}
                  rows={3}
                  className="w-full text-right bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-none p-3 text-sm font-semibold text-slate-850 dark:text-slate-200 focus:ring-1 focus:ring-brand-500 outline-none"
                />
              </div>
              <div className="flex gap-2 pt-4 border-t border-slate-150 dark:border-slate-800 mt-5">
                <button
                  type="submit"
                  disabled={isSavingVoucher}
                  className="flex-1 font-medium text-sm bg-brand-500 hover:bg-brand-600 py-2.5 rounded-none text-white cursor-pointer"
                >
                  {isSavingVoucher ? "جاري التحديث..." : "تحديث وحفظ التعديلات"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingVoucher(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-950 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-none text-sm transition-colors font-medium cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
