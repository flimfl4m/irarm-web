import { useEffect, useRef } from 'react';
import { CtaBand, PageHead, Slot, Unavailable } from '../components/ui';
import { NEWS_INTRO } from '../content/copy';
import { calm, scrollToY } from '../motion/scroll';
import type { PageProps } from '../routes';

export default function News({ data }: PageProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { // twelve at a time; the whole list is in the HTML
    const box = ref.current!;
    const before = Number(history.state?.news ?? 0); // Back to a list that was opened further
    if (before) {
      const list = box.querySelector<HTMLElement>('[data-news-list]');
      [...(list?.children ?? [])].slice(12, before).forEach((li) => li.classList.add('is-on'));
      if (list) list.dataset.shown = String(before);
      if (list && before >= list.children.length) box.querySelector('[data-news-more]')?.parentElement?.remove();
      requestAnimationFrame(() => { if (history.state?.y !== undefined) scrollToY(history.state.y); });
    }
    const more = (e: MouseEvent) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-news-more]');
      if (!b) return;
      const list = box.querySelector<HTMLElement>('[data-news-list]')!;
      const shown = Number(list.dataset.shown ?? 12);
      list.dataset.shown = String(shown + 12);
      history.replaceState({ ...history.state, news: shown + 12 }, '');
      const items = [...list.children] as HTMLElement[];
      items.slice(shown, shown + 12).forEach((li, i) => {
        li.classList.add('is-on');
        if (!calm()) li.animate([{ opacity: 0, transform: 'translateY(46px)' }, { opacity: 1, transform: 'none' }], { duration: 620, delay: i * 60, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
      });
      items[shown]?.querySelector<HTMLElement>('h2 a')?.focus();
      if (shown + 12 >= items.length) b.parentElement!.remove();
    };
    box.addEventListener('click', more);
    return () => box.removeEventListener('click', more);
  }, []);
  return (
    <>
      <PageHead title="Latest News"><p className="lead">{NEWS_INTRO}</p></PageHead>
      <div className="wrap" ref={ref}>{data.failed ? <Unavailable what="The articles" /> : <Slot name="list" html={data.slots.list} />}</div>
      <CtaBand />
    </>
  );
}
