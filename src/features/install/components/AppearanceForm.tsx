import { Segmented } from 'antd';
import { Check } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { Input } from '@/components/ui/Input';
import type { WidgetAppearance } from '@/features/install/types/install.types';
import {
  DEFAULT_WIDGET_COLOR,
  DEFAULT_WIDGET_GREETING,
  isWidgetColor,
  textOnColor,
  toHexColor,
} from '@/features/install/utils/widget.utils';

const SWATCHES = [
  { name: 'Blue', value: DEFAULT_WIDGET_COLOR },
  { name: 'Indigo', value: '#5b5bd6' },
  { name: 'Purple', value: '#7c3aed' },
  { name: 'Pink', value: '#db2777' },
  { name: 'Red', value: '#dc2626' },
  { name: 'Orange', value: '#ea580c' },
  { name: 'Green', value: '#15803d' },
  { name: 'Teal', value: '#0f766e' },
  { name: 'Black', value: '#18181b' },
];

const THEMES: { label: string; value: WidgetAppearance['theme'] }[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
  { label: "Visitor's device", value: 'auto' },
];

const POSITIONS: { label: string; value: WidgetAppearance['position'] }[] = [
  { label: 'Bottom right', value: 'right' },
  { label: 'Bottom left', value: 'left' },
];

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const className = 'mb-1.5 block text-sm font-medium text-[var(--color-text-primary)]';
  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className={className}>
          {label}
        </label>
      ) : (
        <span className={className}>{label}</span>
      )}
      {children}
      {hint}
    </div>
  );
}

export interface AppearanceFormProps {
  appearance: WidgetAppearance;
  websiteName: string;
  onChange: (change: Partial<WidgetAppearance>) => void;
}

export function AppearanceForm({ appearance, websiteName, onChange }: AppearanceFormProps) {
  const id = useId();
  const color = toHexColor(appearance.color);
  const validColor = isWidgetColor(appearance.color);

  return (
    <div className="space-y-5">
      <Field label="Chatbot name" htmlFor={`${id}-title`}>
        <Input
          id={`${id}-title`}
          value={appearance.title}
          placeholder={websiteName}
          maxLength={60}
          onChange={(event) => {
            onChange({ title: event.target.value });
          }}
        />
      </Field>

      <Field label="Welcome message" htmlFor={`${id}-greeting`}>
        <Input
          id={`${id}-greeting`}
          value={appearance.greeting}
          placeholder={DEFAULT_WIDGET_GREETING}
          maxLength={120}
          onChange={(event) => {
            onChange({ greeting: event.target.value });
          }}
        />
      </Field>

      <Field
        label="Brand color"
        htmlFor={`${id}-hex`}
        hint={
          validColor ? null : (
            <p
              id={`${id}-hex-error`}
              role="alert"
              className="mt-1.5 text-xs text-[var(--color-error)]"
            >
              Enter a hex color such as #2563eb. Until then the default blue is used.
            </p>
          )
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {SWATCHES.map((swatch) => {
            const selected = validColor && swatch.value === color;
            return (
              <button
                key={swatch.value}
                type="button"
                aria-label={swatch.name}
                aria-pressed={selected}
                title={swatch.name}
                onClick={() => {
                  onChange({ color: swatch.value });
                }}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-black/10 transition-transform duration-150 hover:scale-110 dark:border-white/20"
                style={{ background: swatch.value, color: textOnColor(swatch.value) }}
              >
                {selected ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <input
            type="color"
            aria-label="Pick any color"
            value={color}
            onChange={(event) => {
              onChange({ color: event.target.value });
            }}
            className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-1"
          />
          <Input
            id={`${id}-hex`}
            value={appearance.color}
            maxLength={9}
            spellCheck={false}
            status={validColor ? undefined : 'error'}
            aria-invalid={!validColor}
            aria-describedby={validColor ? undefined : `${id}-hex-error`}
            className="max-w-36 font-mono"
            onChange={(event) => {
              onChange({ color: event.target.value });
            }}
          />
        </div>
      </Field>

      <Field label="Theme">
        <Segmented
          aria-label="Theme"
          options={THEMES}
          value={appearance.theme}
          onChange={(theme) => {
            onChange({ theme });
          }}
        />
      </Field>

      <Field label="Position">
        <Segmented
          aria-label="Position"
          options={POSITIONS}
          value={appearance.position}
          onChange={(position) => {
            onChange({ position });
          }}
        />
      </Field>
    </div>
  );
}
