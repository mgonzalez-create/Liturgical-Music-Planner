import React from 'react';
import { RectangleHorizontal, RectangleVertical } from 'lucide-react';
import { PrintOrientation } from '../types';

interface OrientationToggleProps {
  value: PrintOrientation;
  onChange: (orientation: PrintOrientation) => void;
  compact?: boolean;
  fullWidth?: boolean;
}

export const OrientationToggle: React.FC<OrientationToggleProps> = ({
  value,
  onChange,
  compact = false,
  fullWidth = false,
}) => {
  return (
    <div
      className={`flex items-center gap-1 p-0.5 bg-[#EAE5DB] rounded-md text-xs ${
        fullWidth ? 'w-full' : 'shrink-0'
      }`}
      role="group"
      aria-label="Orientación de la hoja Carta"
    >
      <button
        type="button"
        onClick={() => onChange('landscape')}
        className={`px-2.5 py-1 rounded font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
          fullWidth ? 'flex-1' : ''
        } ${
          value === 'landscape'
            ? 'bg-white text-[#1E1C1A] shadow-sm'
            : 'text-[#5C554C] hover:text-[#1E1C1A]'
        }`}
        title="Hoja Carta Horizontal (11 × 8.5&quot;) — 2 mitades de 11 × 4.25&quot;"
      >
        <RectangleHorizontal className="w-3.5 h-3.5 text-[#7A1F2B] shrink-0" />
        <span>{compact ? 'Horizontal' : 'Horizontal (11×8.5")'}</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('portrait')}
        className={`px-2.5 py-1 rounded font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
          fullWidth ? 'flex-1' : ''
        } ${
          value === 'portrait'
            ? 'bg-white text-[#1E1C1A] shadow-sm'
            : 'text-[#5C554C] hover:text-[#1E1C1A]'
        }`}
        title="Hoja Carta Vertical (8.5 × 11&quot;) — 2 mitades de 8.5 × 5.5&quot;"
      >
        <RectangleVertical className="w-3.5 h-3.5 text-[#7A1F2B] shrink-0" />
        <span>{compact ? 'Vertical' : 'Vertical (8.5×11")'}</span>
      </button>
    </div>
  );
};
