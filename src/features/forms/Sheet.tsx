import { useEffect, useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './Sheet.module.css';

/** A modal sheet over everything. A press on the dim closes it; Esc is handled by `useKeys`. */
export function Sheet({
  title,
  lead,
  onClose,
  children,
  focusDialogOnOpen = false,
}: {
  title: string;
  lead?: string;
  onClose: () => void;
  children: ReactNode;
  focusDialogOnOpen?: boolean;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const heading = `sheet-${title.replace(/\W+/g, '-').toLowerCase()}`;

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const element = sheet.current;
    if (!element) return;
    const targets = () =>
      [
        ...element.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
        ),
      ].filter((target) => target.getClientRects().length > 0);
    const id = setTimeout(() => {
      (focusDialogOnOpen ? element : (targets()[0] ?? element)).focus();
    }, 80);
    const trap = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const list = targets();
      const first = list[0];
      const last = list[list.length - 1];
      if (!first || !last) {
        event.preventDefault();
        element.focus();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === element)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    element.addEventListener('keydown', trap);
    return () => {
      clearTimeout(id);
      element.removeEventListener('keydown', trap);
      previous?.focus();
    };
  }, [focusDialogOnOpen]);

  return (
    <div
      className={`${styles.modal} ${styles.isOn}`}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.sheet}
        ref={sheet}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={heading}
      >
        <h3 id={heading}>{title}</h3>
        {lead && <Lead>{lead}</Lead>}
        {children}
      </div>
    </div>
  );
}

/** A lead/intro paragraph, the same look `Sheet`'s own `lead` prop renders. */
export function Lead({ children }: { children: ReactNode }) {
  return <p className={styles.lead}>{children}</p>;
}

/** A note below a form's fields — pass `problem` for the error-colored variant. */
export function Note({ problem, children }: { problem?: boolean; children: ReactNode }) {
  return <p className={`${styles.note}${problem ? ` ${styles.isProblem}` : ''}`}>{children}</p>;
}

/** A form field: a `<label>` when `label`/`htmlFor` are given, otherwise a plain grouping `<div>`. */
export function Field({
  label,
  htmlFor,
  children,
}: {
  label?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  if (label || htmlFor) {
    return (
      <label className={styles.field} htmlFor={htmlFor}>
        {label}
        {children}
      </label>
    );
  }
  return <div className={styles.field}>{children}</div>;
}

/** Two fields side by side; stacks on a narrow sheet. */
export function Row({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}

/** The row of actions at the bottom of a sheet. */
export function Acts({
  className,
  children,
}: {
  className?: string | undefined;
  children: ReactNode;
}) {
  return <div className={className ? `${styles.acts} ${className}` : styles.acts}>{children}</div>;
}

/**
 * A sheet's button. `variant="main"` is the one primary action; `variant="danger"` is a
 * destructive action, `armed` its "press again to confirm" look (see `ConfirmButton`).
 */
export function Btn({
  variant,
  armed,
  className,
  onClick,
  ...rest
}: {
  variant?: 'main' | 'danger';
  armed?: boolean;
  className?: string | undefined;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const variantClass =
    variant === 'main' ? styles.isMain : variant === 'danger' ? styles.isDanger : '';
  const armedClass = armed ? styles.isArmed : '';
  return (
    <button
      type="button"
      className={[styles.btn, variantClass, armedClass, className].filter(Boolean).join(' ')}
      {...rest}
      onClick={onClick}
    />
  );
}
