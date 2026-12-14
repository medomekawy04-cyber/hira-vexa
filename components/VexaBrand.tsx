import Image from "next/image";
import Link from "next/link";
import styles from "./vexa-brand.module.css";

export default function VexaBrand() {
  return (
    <Link href="/" className={`vexa-brand ${styles.brand}`} dir="ltr" aria-label="Hire Vexa — الرئيسية">
      <span className={styles.wordmark}>Hire<span>Vexa</span></span>
      <span className={styles.mark} aria-hidden="true">
        <Image src="/vexa-ribbon.webp" width={192} height={192} alt="" loading="eager" unoptimized />
      </span>
    </Link>
  );
}
