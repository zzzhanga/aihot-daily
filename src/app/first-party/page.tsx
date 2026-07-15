import { SiteNav } from "@/app/components/SiteNav";
import { getFirstPartyReport } from "@/lib/first-party";
import type { Metadata } from "next";
import styles from "../signal-pages.module.css";

type PageProps = { searchParams: Promise<{ fresh?: string | string[] }> };

export const metadata: Metadata = {
  title: "一手雷达",
  description: "直接追踪公司官方博客、GitHub、Hugging Face 与 arXiv 的 AI 更新。",
};

export default async function FirstPartyPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const fresh = Array.isArray(params.fresh) ? params.fresh[0] === "1" : params.fresh === "1";
  const report = await getFirstPartyReport({ fresh });
  const numbering = new Map(
    report.sections.flatMap((section) => section.items).map((item, index) => [item.id, index + 1]),
  );

  return (
    <div className={styles.page} data-theme="first-party">
      <a className={styles.skipLink} href="#signals">跳到一手信号</a>
      <SiteNav active="first-party" status={`${report.sourceCount} 个直接源在线`} />

      <main>
        <section className={styles.hero}>
          <div className={styles.heroInner}>
            <p className={styles.kicker}>FIRST-PARTY / NO REPOSTS / FREE PUBLIC SOURCES</p>
            <div className={styles.heroGrid}>
              <div>
                <h1>从源头，<br /><span>看见变化。</span></h1>
                <p className={styles.deck}>
                  不复述媒体转述，只追踪公司官方博客、GitHub、Hugging Face 与 arXiv。
                  这里是一手发布与可验证更新的独立雷达。
                </p>
                <div className={styles.heroActions}>
                  <a href="#signals">浏览直接源 ↓</a>
                  <a href="/first-party?fresh=1">立即刷新 ↻</a>
                </div>
              </div>
              <aside className={styles.brief} aria-label="一手雷达摘要">
                <div className={styles.briefHead}><span>DIRECT SIGNALS</span><span>LIVE</span></div>
                <strong>{String(report.total).padStart(2, "0")}</strong>
                <span>条一手信号 · {report.generatedLabel}</span>
                <div className={styles.briefList}>
                  <div><b>{report.sourceCount}</b><small>在线源</small></div>
                  <div><b>{report.domesticCount}</b><small>国产厂商命中</small></div>
                </div>
              </aside>
            </div>
            <div className={styles.statGrid}>
              {report.sections.map((section) => (
                <a className={styles.stat} href={`#${section.id}`} key={section.id}>
                  <span className={styles.statMark}>{section.mark}</span>
                  <span>{section.label}</span>
                  <strong>{String(section.count).padStart(2, "0")}</strong>
                </a>
              ))}
            </div>
          </div>
        </section>

        <div className={styles.sourceRail}>
          <div className={styles.sourceRailInner}>
            <strong>SOURCE STATUS</strong>
            {report.sources.map((source) => (
              <span data-ok={source.ok} key={source.name}>{source.name}</span>
            ))}
          </div>
        </div>

        <div className={styles.bodyInner} id="signals">
          <nav className={styles.anchorNav} aria-label="一手信号分类">
            <strong>CHANNELS</strong>
            {report.sections.map((section) => (
              <a href={`#${section.id}`} key={section.id}>{section.label}<small>{section.count}</small></a>
            ))}
          </nav>

          {report.sections.map((section) => (
            <section className={styles.section} id={section.id} key={section.id}>
              <div className={styles.sectionHeading}>
                <div className={styles.sectionTitle}>
                  <span className={styles.sectionMark}>{section.mark}</span>
                  <div><p>PRIMARY CHANNEL</p><h2>{section.label}</h2></div>
                </div>
                <strong>{String(section.count).padStart(2, "0")}</strong>
              </div>
              {section.items.length ? (
                <div className={styles.cardGrid}>
                  {section.items.map((item) => (
                    <article className={styles.card} key={item.id}>
                      <div className={styles.cardTop}>
                        <span className={styles.number}>NO. {String(numbering.get(item.id)).padStart(2, "0")}</span>
                        <span>{item.organization}</span>
                      </div>
                      <h3><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h3>
                      <p className={styles.summary}>{item.summary}</p>
                      <div className={styles.chips}>
                        <span>{item.sourceName}</span>
                        <span>{item.categoryLabel}</span>
                        {item.reasons.slice(0, 2).map((reason) => <span key={reason}>{reason}</span>)}
                      </div>
                      <div className={styles.cardFooter}>
                        <span>{item.publishedLabel}</span>
                        <a href={item.url} target="_blank" rel="noopener noreferrer">打开直接源 ↗</a>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <div className={styles.empty}>这个通道暂时没有通过时效筛选的新信号。</div>}
            </section>
          ))}

          <section className={styles.sourcePanel} aria-labelledby="source-title">
            <h2 id="source-title">本页监测源</h2>
            <div className={styles.sourceList}>
              {report.sources.map((source) => (
                <div className={styles.sourceItem} key={source.name}>
                  <strong>{source.name}</strong>
                  <span>{source.channel} · <b data-ok={source.ok}>{source.ok ? `${source.count} 条` : "本轮不可用"}</b></span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <strong>一手雷达不依赖 AI HOT，也不抓取付费 X API。</strong>
          <div className={styles.footerMeta}>
            本期共 {report.total} 条；数据来自公司官方 RSS、GitHub REST API、Hugging Face Hub API 与 arXiv Atom API。摘要为结构化中文提要，请以直接源为准。
          </div>
        </div>
      </footer>
    </div>
  );
}
