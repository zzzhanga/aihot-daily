"use client";

import styles from "./error.module.css";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className={styles.errorPage}>
      <span>503 / SIGNAL LOST</span>
      <h1>今天的信号暂时断了一下。</h1>
      <p>AI HOT 可能正在更新或短时不可用。稍等片刻，再试一次。</p>
      <button type="button" onClick={reset}>重新连接 ↻</button>
    </main>
  );
}
