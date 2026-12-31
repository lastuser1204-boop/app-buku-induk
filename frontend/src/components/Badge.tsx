import type { ReactNode } from 'react';

type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'border-slate-300 bg-slate-100 text-navy',
  success: 'border-kpi-green-dark/40 bg-kpi-green/15 text-[#3d6218]',
  warning: 'border-kpi-orange-dark/40 bg-kpi-orange/15 text-[#8a5500]',
  danger: 'border-red-300 bg-red-50 text-red-800',
  info: 'border-brand-light/40 bg-brand-soft text-brand-darker',
};

export function Badge({
  variant = 'neutral',
  children,
  className = '',
}: {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-semibold ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
