import type { ReactNode } from 'react';

type AlertVariant = 'error' | 'success' | 'warning' | 'info';

const VARIANT_CLASSES: Record<AlertVariant, string> = {
  error: 'border-l-4 border-red-600 bg-red-50 text-red-900',
  success: 'border-l-4 border-kpi-green-dark bg-kpi-green/15 text-[#2d4a10]',
  warning: 'border-l-4 border-kpi-orange bg-kpi-orange/15 text-[#7a4b00]',
  info: 'border-l-4 border-brand bg-brand-soft text-brand-darker',
};

export function Alert({
  variant = 'info',
  children,
  className = '',
}: {
  variant?: AlertVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-sm border border-slate-200/70 px-4 py-3 text-sm leading-relaxed shadow-sm ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </div>
  );
}
