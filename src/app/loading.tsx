import styles from "./loading.module.css";

export default function Loading() {
  return (
    <main className={styles.loading} aria-label="正在整理 AI 日报">
      <div className={styles.mark}>AI</div>
      <p>正在连接今日信号</p>
      <span>AI HOT DAILY EDIT</span>
    </main>
  );
}
