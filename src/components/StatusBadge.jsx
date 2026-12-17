import React from 'react';

const VARIANT_CLASSES = {
  success: 'bg-success-container text-on-success-container',
  warning: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
};

export default function StatusBadge({ variant = 'success', children, className = '' }) {
  const colors = VARIANT_CLASSES[variant] || VARIANT_CLASSES.success;
  return (
    <span
      role="status"
      className={`inline-flex items-center px-2.5 py-1 rounded-full ${colors} ${className}`.trim()}
    >
      <span className="font-label text-label-md tabular-nums">{children}</span>
    </span>
  );
}
