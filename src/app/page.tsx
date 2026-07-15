import { getBeijingToday, getDailyReport, normalizeRequestedDate } from "@/lib/aihot";
import Link from "next/link";
import styles from "./page.module.css";

type PageProps = {
  searchParams: Promise<{
    date?: string | string[];
    fresh?: string | string[];
  }>;
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function ArrowUpRight() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 12 12 4M6 4h6v6" />
    </svg>
  );
}

function SignalMark() {
  return (
    <span className={styles.signalMark} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export default async function Home({ searchParams }: PageProps) {
  const params = await searchParams;
  const requestedDate = normalizeRequestedDate(first(params.date));
  const report = await getDailyReport({
    date: requestedDate,
    fresh: first(params.fresh) === "1",
  });
  const refreshHref = `/?date=${encodeURIComponent(report.requestedDate)}&fresh=1`;

  return (
    <>
      <a className={styles.skipLink} href="#daily-content">
        跳到日报正文
      </a>

      <header className={styles.topbar} id="top">
        <div className={styles.topbarInner}>
          <Link className={styles.brand} href="/" aria-label="AI 日知社首页">
            <span className={styles.brandSeal}>AI</span>
            <span>
              <strong>日知社</strong>
              <small>DAILY SIGNAL</small>
            </span>
          </Link>

          <div className={styles.liveStatus}>
            <SignalMark />
            <span>AI HOT · 免费观察雷达</span>
          </div>

          <form className={styles.dateForm} method="get" action="/">
            <label htmlFor="issue-date">查阅往期</label>
            <input
              id="issue-date"
              name="date"
              type="date"
              max={getBeijingToday()}
              defaultValue={report.requestedDate}
            />
            <button type="submit">打开</button>
          </form>
        </div>
      </header>

      <main id="daily-content">
        <section className={styles.hero} aria-labelledby="hero-title">
          <div className={styles.paperGrid} aria-hidden="true" />
          <div className={styles.orbit} aria-hidden="true">✦</div>
          <div className={styles.heroInner}>
            <div className={styles.issueLine}>
              <span>ISSUE · {report.date.replaceAll("-", ".")}</span>
              <span className={styles.issueRule} />
              <span className={styles.issueDate}>{report.dateLabel}</span>
              {report.radar.total > 0 && (
                <span className={styles.issueRadar}>{report.radar.total} WATCHED</span>
              )}
            </div>

            <div className={styles.heroLayout}>
              <div className={styles.heroCopy}>
                <p className={styles.eyebrow}>THE DAILY BRIEFING FOR AI BUILDERS</p>
                <h1 id="hero-title">
                  今日 AI，
                  <span>只读值得的。</span>
                </h1>
                <p className={styles.deck}>
                  从模型迭代到产品现场，从论文脉络到行业风向。
                  <br />
                  五个版块，一次读完今天真正重要的 AI 动态。
                </p>

                {report.isFallback && (
                  <p className={styles.fallbackNote} role="status">
                    <span>!</span>
                    所选日期尚无日报，已自动切换到最近一期：{report.dateCompact}
                  </p>
                )}

                <div className={styles.heroActions}>
                  <a className={styles.primaryAction} href="#ai-models">
                    开始阅读
                    <span aria-hidden="true">↓</span>
                  </a>
                  <a className={styles.secondaryAction} href={refreshHref}>
                    立即更新
                    <span aria-hidden="true">↻</span>
                  </a>
                </div>
              </div>

              <div className={styles.totalPoster} aria-label={`本期共 ${report.total} 条`}>
                <span className={styles.posterLabel}>TODAY&apos;S EDIT</span>
                <strong>{String(report.total).padStart(2, "0")}</strong>
                <span className={styles.posterUnit}>条 / 精选</span>
                <div className={styles.posterStamp}>BEIJING<br />TIME</div>
              </div>
            </div>

            <div className={styles.heroFooter}>
              <p>{report.generatedLabel}</p>
              <p>
                免费观察雷达 · {report.radar.personTargets} 位关键人物 · {report.radar.domesticTargets} 家国产厂商
              </p>
            </div>

            <div className={styles.sectionStats} aria-label="五版块统计">
              {report.sections.map((section, index) => (
                <a key={section.slug} href={`#${section.slug}`} className={styles.statCard}>
                  <span className={styles.statIndex}>0{index + 1}</span>
                  <span className={styles.statMark}>{section.mark}</span>
                  <span className={styles.statName}>{section.label}</span>
                  <strong>{String(section.count).padStart(2, "0")}</strong>
                </a>
              ))}
            </div>
          </div>
        </section>

        {report.radar.total > 0 && (
          <aside className={styles.radar} aria-labelledby="radar-title">
            <div className={styles.radarInner}>
              <div className={styles.radarHeader}>
                <div className={styles.radarTitleBlock}>
                  <p>WATCHLIST / FREE PUBLIC SIGNALS</p>
                  <h2 id="radar-title">观察雷达</h2>
                  <span>
                    从 AI HOT 今日精选池捕获关键人物与国产模型厂商动态，命中内容已在原五版块内优先排列。
                  </span>
                </div>
                <div className={styles.radarMetrics} aria-label="观察雷达统计">
                  <div>
                    <strong>{String(report.radar.total).padStart(2, "0")}</strong>
                    <span>本期命中</span>
                  </div>
                  <div>
                    <strong>{String(report.radar.personCount).padStart(2, "0")}</strong>
                    <span>人物信号</span>
                  </div>
                  <div>
                    <strong>{String(report.radar.domesticCount).padStart(2, "0")}</strong>
                    <span>国产厂商</span>
                  </div>
                  <div>
                    <strong>+{report.radar.addedCount}</strong>
                    <span>今日增补</span>
                  </div>
                </div>
              </div>

              <div className={styles.radarGrid}>
                {report.radar.signals.map((item, index) => (
                  <article className={styles.radarCard} key={`radar-${item.id}`}>
                    <div className={styles.radarCardTopline}>
                      <span>SIGNAL / {String(index + 1).padStart(2, "0")}</span>
                      {item.isRadarAddition && <strong>NEW</strong>}
                    </div>
                    <div className={styles.radarBadges}>
                      {item.watchlistHits.slice(0, 2).map((hit) => (
                        <span data-kind={hit.kind} key={hit.id}>
                          {hit.kind === "person" ? "关键人物" : "国产模型"} · {hit.label}
                        </span>
                      ))}
                    </div>
                    <h3>
                      <a
                        href={item.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {item.title}
                      </a>
                    </h3>
                    <div className={styles.radarCardFooter}>
                      <span>{item.sourceName}</span>
                      <span>{item.publishedLabel ?? report.dateCompact}</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </aside>
        )}

        <nav className={styles.anchorNav} aria-label="日报版块导航">
          <div className={styles.anchorNavInner}>
            <span className={styles.contentsLabel}>CONTENTS</span>
            {report.sections.map((section, index) => (
              <a key={section.slug} href={`#${section.slug}`}>
                <span>0{index + 1}</span>
                {section.label}
                <small>{section.count}</small>
              </a>
            ))}
          </div>
        </nav>

        <div className={styles.contentShell}>
          {report.sections.map((section, sectionIndex) => (
            <section
              className={styles.dailySection}
              id={section.slug}
              data-tone={section.slug}
              key={section.slug}
            >
              <div className={styles.sectionHeading}>
                <div className={styles.sectionTitleGroup}>
                  <span className={styles.sectionNumber}>0{sectionIndex + 1}</span>
                  <span className={styles.sectionGlyph}>{section.mark}</span>
                  <div>
                    <p>SECTION / {section.slug.toUpperCase()}</p>
                    <h2>{section.label}</h2>
                  </div>
                </div>
                <div className={styles.sectionCount}>
                  <strong>{String(section.count).padStart(2, "0")}</strong>
                  <span>本期条目</span>
                </div>
              </div>

              {section.items.length > 0 ? (
                <div className={styles.cardGrid}>
                  {section.items.map((item) => (
                    <article
                      className={styles.card}
                      data-watch={item.watchlistHits.length > 0 ? "true" : undefined}
                      key={item.id}
                    >
                      <div className={styles.cardTopline}>
                        <span>NO. {String(item.number).padStart(2, "0")}</span>
                        <span>{section.mark}</span>
                      </div>
                      {item.watchlistHits.length > 0 && (
                        <div className={styles.watchBadges}>
                          {item.watchlistHits.slice(0, 2).map((hit) => (
                            <span data-kind={hit.kind} key={hit.id}>
                              {hit.kind === "person" ? "关键人物" : "国产模型"} · {hit.label}
                            </span>
                          ))}
                          {item.isRadarAddition && <strong>今日增补</strong>}
                        </div>
                      )}
                      <h3>
                        <a
                          href={item.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.title}
                        </a>
                      </h3>
                      <a
                        className={styles.sourceChip}
                        href={item.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span aria-hidden="true" />
                        {item.sourceName}
                      </a>
                      <p className={styles.summary}>{item.summary}</p>
                      <div className={styles.cardFooter}>
                        <span>
                          {item.isRadarAddition ? "雷达新增 · " : "入选 · "}
                          {item.publishedLabel ?? report.dateCompact}
                        </span>
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`阅读原文：${item.title}`}
                        >
                          阅读原文
                          <ArrowUpRight />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className={styles.emptySection}>
                  <span>{section.mark}</span>
                  <p>本期这个版块暂时没有入选条目。</p>
                </div>
              )}
            </section>
          ))}
        </div>

        <footer className={styles.footer}>
          <div className={styles.footerInner}>
            <div className={styles.footerHeadline}>
              <span>END OF ISSUE</span>
              <strong>今天读到这里，<br />明天继续保持好奇。</strong>
            </div>
            <div className={styles.footerMeta}>
              <p>
                本期共收录 <strong>{report.total}</strong> 条 AI 动态，含 {report.radar.addedCount} 条观察雷达增补，按五个固定版块连续编号。
              </p>
              <p>
                数据源：
                <a
                  href={report.attribution.canonical}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {report.attribution.source}
                  <ArrowUpRight />
                </a>
                · 摘要由 AI HOT 整理，重要事实请回原文核对。
              </p>
              <a className={styles.backToTop} href="#top">返回顶部 ↑</a>
            </div>
          </div>
        </footer>
      </main>
    </>
  );
}
