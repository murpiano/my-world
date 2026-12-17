import { useEffect, useRef } from 'react';
import markup from './signature.html?raw';
import { attachMurpianoSignature } from './murpianoSignature';
import './signature.css';
import styles from './Signature.module.css';

export function Signature() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anchor = root.current?.querySelector<HTMLAnchorElement>('a.mp-signature');
    if (anchor) return attachMurpianoSignature(anchor);
  }, []);
  // Trusted, bundled brand artwork; never contains user-provided HTML.
  return (
    <div ref={root} className={styles.signature} dangerouslySetInnerHTML={{ __html: markup }} />
  );
}
