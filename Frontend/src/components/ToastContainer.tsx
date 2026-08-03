import React, { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Coins, Star, Flame, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types/telemetry';

const ToastItem: React.FC<{ toast: ToastMessage }> = ({ toast }) => {
  const removeToast = useAppStore((state) => state.removeToast);

  useEffect(() => {
    const timer = setTimeout(() => {
      removeToast(toast.id);
    }, 3500);

    return () => clearTimeout(timer);
  }, [toast.id, removeToast]);

  const getStyleAndIcon = () => {
    switch (toast.type) {
      case 'coin':
        return {
          bg: 'bg-[#3D251E] border-2 border-amber-500 shadow-[0_4px_0_#1A0E0A] text-amber-300',
          icon: <Coins className="w-4 h-4 text-amber-400 shrink-0" />,
        };
      case 'xp':
        return {
          bg: 'bg-[#2C1A14] border-2 border-indigo-500 shadow-[0_4px_0_#1A0E0A] text-indigo-300',
          icon: <Star className="w-4 h-4 text-indigo-400 shrink-0" />,
        };
      case 'burnout':
        return {
          bg: 'bg-rose-950/90 border-2 border-rose-600 shadow-[0_4px_0_#4C0519] text-rose-200 animate-bounce',
          icon: <Flame className="w-4 h-4 text-rose-400 shrink-0" />,
        };
      case 'info':
      default:
        return {
          bg: 'bg-[#3D251E] border-2 border-[#5C3A21] shadow-[0_4px_0_#1A0E0A] text-[#FFF8E7]',
          icon: <Info className="w-4 h-4 text-amber-300 shrink-0" />,
        };
    }
  };

  const { bg, icon } = getStyleAndIcon();

  return (
    <div
      className={`pointer-events-auto flex items-center justify-between space-x-3 px-4 py-2.5 rounded-xl font-bold text-xs shadow-lg transition-all animate-in slide-in-from-bottom-2 ${bg}`}
    >
      <div className="flex items-center space-x-2">
        {icon}
        <span>{toast.message}</span>
      </div>
      <button
        onClick={() => removeToast(toast.id)}
        className="p-0.5 hover:opacity-80 transition-opacity"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useAppStore((state) => state.toasts);

  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 right-6 z-50 flex flex-col space-y-2.5 max-w-xs pointer-events-none">
      {toasts.slice(-5).map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
};
