import { useMemo } from 'react';
import { useDrift } from '../hooks/useDrift';
import { useAsync } from '../hooks/useAsync';
import { invalidateContent } from '../content/changes';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { usePalette } from '../hooks/usePalette';
import { Knob } from '../components/ui/Knob';
import { Orrery, type PlanetStat } from '../components/home/Orrery';
import { CometTicker, EssayStrip, NoteLedger, Oracle, Scale, ShelfStrip } from '../components/home/HomeSections';
import { DemoBadge } from '../components/list/DemoBadge';
import { ErrorState } from '../components/state/ErrorState';
import { getHome, peekHome, listGuestbook } from '../content/loader';
import type { WorldKey } from '../config/worlds';

export function HomePage() {
  useDocumentTitle();
  const drift = useDrift();
  const palette = usePalette();
  const content = useAsync(getHome, [], peekHome);
  const home = content.status === 'ready' ? content.data : null;
  const homeFailed = content.status === 'error' || home?.failed.length === 4;
  const guestbook = useAsync(() => listGuestbook(0, 8), []);
  const guests = guestbook.status === 'ready' ? guestbook.data : null;
  const guestsFailed = guestbook.status === 'error';

  const stats = useMemo<Partial<Record<WorldKey, PlanetStat>> | undefined>(() => {
    const out: Partial<Record<WorldKey, PlanetStat>> = {};
    for (const kind of ['essays', 'notes', 'shelf', 'files'] as const) {
      const stat = home?.stats[kind];
      if (homeFailed || home?.failed.includes(kind)) out[kind] = { count: 0, failed: true };
      else if (stat) out[kind] = { count: stat.count, latest: stat.latest ?? undefined };
    }
    if (guests) {
      const latestGuest = guests.items.reduce<string | undefined>(
        (m, g) => (g.createdAt && (!m || g.createdAt > m) ? g.createdAt : m),
        undefined,
      );
      out.guestbook = { count: guests.total, latest: latestGuest ? latestGuest.slice(0, 10) : undefined };
    } else if (guestsFailed) {
      out.guestbook = { count: 0, failed: true };
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }, [home, homeFailed, guests, guestsFailed]);

  return (
    <main id="main" className="home" tabIndex={-1}>
      <section className="hero" aria-labelledby="hero-h">
        <div className="hero__copy">
          <p className="hero__kicker latin">Systema · entroaxiom · MMXXVI</p>
          <h1 id="hero-h" className="hero__title display">
            <span className="hero__line">在无序的熵变中，</span>
            <span className="hero__line hero__line--accent">确立世界的公理。</span>
          </h1>
          <div className="hero__actions">
            <Knob to="/atlas" size="lg">走进星图</Knob>
            <Knob tone="dark" size="lg" onClick={drift}>随机漂流</Knob>
            <button type="button" className="text-action hero__search" onClick={palette.open}>
              <span className="only-wide">或按 <kbd>/</kbd> 检索星空</span>
              <span className="only-mob">检索星空</span>
            </button>
          </div>
          <DemoBadge />
        </div>
        <div className="hero__orrery">
          <Orrery stats={stats} />
        </div>
        <div className="hero__cue" aria-hidden="true"><span /></div>
      </section>

      <div className="home-body">
        <Oracle />
        {homeFailed ? (
          <section className="home-sec" aria-label="随笔、笔记与书影音">
            <ErrorState onRetry={invalidateContent} />
          </section>
        ) : (
          <>
            <EssayStrip home={home} onRetry={invalidateContent} />
            <div className="home-split">
              <NoteLedger home={home} onRetry={invalidateContent} />
              <ShelfStrip home={home} onRetry={invalidateContent} />
            </div>
          </>
        )}
        <CometTicker messages={guests?.items ?? null} failed={guestsFailed} onRetry={guestbook.retry} />
        {!homeFailed && home?.failed.includes('files') && <ErrorState message="暂时无法读取档案统计。" onRetry={invalidateContent} />}
        <Scale home={home} guests={guests?.total} />
      </div>
    </main>
  );
}
