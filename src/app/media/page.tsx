import { SiteNav } from "@/app/components/SiteNav";
import { getMediaReport } from "@/lib/media";
import type { Metadata } from "next";
import styles from "../signal-pages.module.css";

type PageProps = { searchParams: Promise<{ fresh?: string | string[] }> };

export const metadata: Metadata = {
  title: "媒体观察",
  description: "按相关度、重要性、可信度、关注名单与时效筛选国内外 AI 科技媒体报道。",
};

export default async function MediaPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const fresh = Array.isArray(params.fresh) ? params.fresh[0] === "1" : params.fresh === "1";
  const report = await getMediaReport({ fresh });

  return (
    <div className={styles.page} data-theme="media">
      <a className={styles.skipLink} href="#media-list">跳到媒体入选内容</a>
      <SiteNav active="media" status={`${report.sourceCount} 家媒体源在线`} />

      <main>
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <p className={styles.kicker}>EDITORIAL WATCH / FILTERED / SOURCE-BALANCED</p>
            <div className={styles.heroGrid}>
              <div>
                <h1>不是热闹，<br /><span>是有效报道。</span></h1>
                <p className={styles.deck}>
                  国内外科技媒体先过硬筛选，再按相关度、重要性、可信度、关注名单与时效打分。
                  每家媒体最多两条，同一事件只留主报道。
                </p>
                <div className={styles.heroActions}>
                  <a href="#media-list">查看今日入选 ↓</a>
                  <a href="/media?fresh=1">重新筛选 ↻</a>
                </div>
              </div>
              <aside className={styles.brief} aria-label="媒体观察摘要">
                <div className={styles.briefHead}><span>EDITOR&apos;S CUT</span><span>≥ {report.threshold}</span></div>
                <strong>{String(report.total).padStart(2, "0")}</strong>
                <span>条入选报道 · {report.generatedLabel}</span>
                <div className={styles.briefList}>
                  <div><b>{report.domesticCount}</b><small>国内</small></div>
                  <div><b>{report.overseasCount}</b><small>海外</small></div>
                </div>
              </aside>
            </div>
            <div className={styles.statGrid}>
              <div className={styles.stat}><span className={styles.statMark}>源</span><span>在线媒体源</span><strong>{report.sourceCount}</strong></div>
              <div className={styles.stat}><span className={styles.statMark}>扫</span><span>本轮扫描</span><strong>{report.candidateCount}</strong></div>
              <div className={styles.stat}><span className={styles.statMark}>线</span><span>入选分数线</span><strong>{report.threshold}</strong></div>
              <div className={styles.stat}><span className={styles.statMark}>额</span><span>单一媒体上限</span><strong>02</strong></div>
            </div>
          </div>
        </section>

        <div className={styles.sourceRail}>
          <div className={styles.sourceRailInner}>
            <strong>MEDIA SOURCES</strong>
            {report.sources.map((source) => (
              <span data-ok={source.ok} key={source.name}>{source.region} · {source.name}</span>
            ))}
          </div>
        </div>

        <div className={styles.bodyInner} id="media-list">
          <section className={styles.method} aria-labelledby="method-title">
            <div className={styles.methodIntro}>
              <p>SELECTION METHOD / 100</p>
              <h2 id="method-title">五维评分，硬门槛入选</h2>
              <span>低于 70 分直接丢弃；重复 −30、商业推广 −20、传闻 −25、仅股价波动 −15。</span>
            </div>
            <div className={styles.scoreGrid}>
              <div><strong>30</strong><span>AI 相关度</span><small>是否直接涉及模型、产品或关键主体</small></div>
              <div><strong>25</strong><span>事件重要性</span><small>发布、开源、融资、监管或原创研究</small></div>
              <div><strong>20</strong><span>信源可信度</span><small>原始报道与稳定编辑标准优先</small></div>
              <div><strong>15</strong><span>关注名单</span><small>关键人物与国产模型厂商命中</small></div>
              <div><strong>10</strong><span>时效</span><small>越接近当前北京时间权重越高</small></div>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="selected-title">
            <div className={styles.sectionHeading}>
              <div className={styles.sectionTitle}>
                <span className={styles.sectionMark}>选</span>
                <div><p>MEDIA OBSERVATION</p><h2 id="selected-title">今日入选</h2></div>
              </div>
              <strong>{String(report.total).padStart(2, "0")}</strong>
            </div>

            {report.items.length ? (
              <div className={styles.cardGrid}>
                {report.items.map((item, index) => (
                  <article className={styles.card} key={item.id}>
                    <div className={styles.cardTop}>
                      <span className={styles.number}>NO. {String(index + 1).padStart(2, "0")}</span>
                      <span className={styles.score}>{item.score} / 100</span>
                    </div>
                    <h3><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h3>
                    <p className={styles.summary}>{item.summary}</p>
                    <div className={styles.chips}>
                      <span>{item.region} · {item.sourceName}</span>
                      <span>{item.categoryLabel}</span>
                      {item.reasons.slice(0, 3).map((reason) => <span key={reason}>{reason}</span>)}
                    </div>
                    <div className={styles.cardFooter}>
                      <span>{item.publishedLabel}</span>
                      <a href={item.url} target="_blank" rel="noopener noreferrer">阅读报道 ↗</a>
                    </div>
                  </article>
                ))}
              </div>
            ) : <div className={styles.empty}>本轮没有报道达到 {report.threshold} 分。媒体源仍会继续按缓存周期更新。</div>}
          </section>

          <section className={styles.sourcePanel} aria-labelledby="media-source-title">
            <h2 id="media-source-title">媒体源与本轮结果</h2>
            <div className={styles.sourceList}>
              {report.sources.map((source) => (
                <div className={styles.sourceItem} key={source.name}>
                  <strong>{source.region} · {source.name}</strong>
                  <span><b data-ok={source.ok}>{source.ok ? `${source.count} 条过线` : "本轮不可用"}</b></span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <strong>媒体观察是第三层视角：补充报道与分析，不冒充一手信息。</strong>
          <div className={styles.footerMeta}>
            本轮从 {report.candidateCount} 篇公开 RSS 条目中选出 {report.total} 篇。入选理由与分数公开展示；摘要为结构化中文提要，事实请回原报道核验。
          </div>
        </div>
      </footer>
    </div>
  );
}
