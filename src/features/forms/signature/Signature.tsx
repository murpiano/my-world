import { useEffect, useRef } from 'react';
import markup from './signature.html?raw';
import { attachSignature } from './signature.js';
import './signature.css';
import styles from './Signature.module.css';

export function Signature() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anchor = root.current?.querySelector<HTMLElement>('.mp-signature');
    if (anchor) return attachSignature(anchor);
  }, []);
  // Trusted, bundled brand artwork; never contains user-provided HTML.
  return (
    <div ref={root} className={styles.signature} dangerouslySetInnerHTML={{ __html: markup }} />
  );
}
