import React, { useRef, useState } from 'react';
import { Paperclip, Eye, Trash2, Upload, Image as ImageIcon, X } from 'lucide-react';

interface AttachmentUploaderProps {
  attachmentUrl?: string;
  attachmentName?: string;
  onUpload: (dataUrl: string, fileName: string) => void;
  onRemove?: () => void;
  readOnly?: boolean;
}

export const AttachmentUploader: React.FC<AttachmentUploaderProps> = ({
  attachmentUrl,
  attachmentName,
  onUpload,
  onRemove,
  readOnly = false
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showModal, setShowModal] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('يرجى اختيار صورة فقط (PNG, JPG, JPEG)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        onUpload(result, file.name);
      }
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (attachmentUrl) {
    return (
      <div className="inline-flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900 transition-colors"
          title="معاينة الإيصال والمرفق"
        >
          <Paperclip size={14} className="text-indigo-600" />
          <span className="truncate max-w-[100px]">{attachmentName || 'مرفق إيصال'}</span>
          <Eye size={12} className="opacity-70" />
        </button>

        {!readOnly && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="text-rose-500 hover:text-rose-700 p-1 hover:bg-rose-50 rounded"
            title="حذف المرفق"
          >
            <Trash2 size={13} />
          </button>
        )}

        {showModal && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setShowModal(false)}>
            <div className="bg-white dark:bg-slate-900 rounded-xl p-4 max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-700" onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-center mb-3 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                  <ImageIcon size={18} className="text-indigo-500" />
                  <span>{attachmentName || 'صورة الإيصال / المرفق'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>
              <div className="max-h-[75vh] overflow-auto flex items-center justify-center bg-slate-950 rounded-lg p-2">
                <img src={attachmentUrl} alt="Receipt Attachment" className="max-w-full max-h-[70vh] object-contain rounded" />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (readOnly) return null;

  return (
    <div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center gap-1 px-2 py-1 text-xs font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200 dark:border-slate-700 transition-colors"
        title="إرفاق صورة فاتورة أو إيصال سداد"
      >
        <Upload size={13} />
        <span>إرفاق إيصال</span>
      </button>
    </div>
  );
};
