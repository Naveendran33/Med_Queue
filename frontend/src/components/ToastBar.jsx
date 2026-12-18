import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export function ToastBar({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={`fixed bottom-5 right-5 z-50 max-w-md flex items-start gap-3 px-4 py-3.5 rounded-[12px] border shadow-lg transition-all ${
        isError
          ? 'bg-[#fdecec] border-[#f5c2c2] text-[#c92a2a]'
          : 'bg-[#141413] border-[#262c29] text-[#f8f7f4]'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 shrink-0 text-[#c92a2a] mt-0.5" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#e8f0ec] mt-0.5" aria-hidden="true" />
      )}
      <div className="text-[13px] font-medium leading-snug flex-1">{toast.message}</div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className={`p-1 rounded-md shrink-0 ${isError ? 'hover:bg-[#fbd5d5]' : 'hover:bg-white/10'}`}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
