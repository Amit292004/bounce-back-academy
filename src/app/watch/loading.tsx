import styles from './page.module.css';

export default function WatchLoading() {
  return (
    <div className={styles.pageShell}>
      <div className={styles.accentStripe} />
      <header className={styles.topHeader}>
        <div className={styles.headerLeft}>
          <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 8 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="skeleton" style={{ width: 120, height: 10, borderRadius: 4 }} />
            <div className="skeleton" style={{ width: 220, height: 14, borderRadius: 4 }} />
          </div>
        </div>
        <div className="skeleton" style={{ width: 110, height: 36, borderRadius: 8 }} />
      </header>

      <div className={styles.workspace}>
        <div className={styles.playerSlot}>
          <div className={`${styles.skeletonStage} skeleton`} />
        </div>
        <div className={styles.primaryDetailsColumn}>
          <div className={styles.studioDock}>
            <div className="skeleton" style={{ width: 160, height: 28, borderRadius: 8 }} />
            <div className="skeleton" style={{ width: 220, height: 28, borderRadius: 8 }} />
          </div>
          <div className={styles.infoPanel}>
            <div className="skeleton" style={{ width: '65%', height: 24, borderRadius: 6 }} />
            <div className="skeleton" style={{ width: '40%', height: 16, borderRadius: 6 }} />
          </div>
        </div>
        <aside className={styles.studyRail}>
          <div className={styles.railTabs}>
            <div className="skeleton" style={{ height: 34, borderRadius: 8 }} />
            <div className="skeleton" style={{ height: 34, borderRadius: 8 }} />
            <div className="skeleton" style={{ height: 34, borderRadius: 8 }} />
          </div>
          <div className={styles.playlistList}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton" style={{ height: 68, borderRadius: 10 }} />
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
