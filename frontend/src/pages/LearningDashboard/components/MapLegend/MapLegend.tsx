import { useTranslation } from "react-i18next";
import Icon from "@/shared/components/Icon";
import styles from "./MapLegend.module.scss";

/** 學習地圖圖例：說明節點外環左半是教學、右半是練習 */
function MapLegend() {
  const { t } = useTranslation("dashboard");

  return (
    <ul className={styles.legend} aria-label={t("legend.label")}>
      <li className={styles.item}>
        <svg className={styles.ring} viewBox="0 0 20 20" aria-hidden="true">
          <path d="M9 3 A7 7 0 0 0 9 17" className={styles.teach} />
          <path d="M11 3 A7 7 0 0 1 11 17" className={styles.rest} />
        </svg>
        {t("legend.tutorial")}
      </li>
      <li className={styles.item}>
        <svg className={styles.ring} viewBox="0 0 20 20" aria-hidden="true">
          <path d="M9 3 A7 7 0 0 0 9 17" className={styles.rest} />
          <path d="M11 3 A7 7 0 0 1 11 17" className={styles.practice} />
        </svg>
        {t("legend.practice")}
      </li>
      <li className={styles.item}>
        <Icon name="lock" className={styles.lock} decorative />
        {t("legend.practiceLocked")}
      </li>
    </ul>
  );
}

export default MapLegend;
