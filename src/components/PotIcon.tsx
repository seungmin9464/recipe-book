import styles from "./PotIcon.module.scss";
export default function PotIcon({ animated = false, size = 74 }: { animated?: boolean; size?: number }) {
  return <svg role="img" aria-label="김이 올라오는 냄비" width={size} height={size} viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <g className={animated ? styles.steam : undefined} stroke="#888" strokeWidth="1.4">
      <path d="M31 23 C23 14 41 13 33 4" /><path d="M49 22 C40 14 55 13 48 4" />
    </g>
    <g className={animated ? styles.lid : undefined}>
      <path d="M17 37 Q40 25 63 37 M12 39 H68 M35 28 V24 H45 V28" />
    </g>
    <path d="M16 44 L21 65 Q22 72 30 72 H50 Q58 72 59 65 L64 44 Z M7 45 H16 M64 45 H73" />
  </svg>;
}
