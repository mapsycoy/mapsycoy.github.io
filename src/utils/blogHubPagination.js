export const batchSize = (wide) => wide ? 12 : 6;
export const nextVisible = (count, wide, total) => Math.min(total, count + batchSize(wide));

// Translate old numbered bookmarks into a minimum visible count. Earlier
// posts remain visible, and the old URL/hash need not be rewritten.
export function initialVisible(total, wide, legacyPage, legacyPageSize = 8) {
  const pages = Math.max(1, Math.ceil(total / legacyPageSize));
  const page = typeof legacyPage === 'string' && /^\d+$/.test(legacyPage)
    ? Math.min(pages, Math.max(1, Number(legacyPage))) : 1;
  return Math.min(total, Math.max(batchSize(wide), page > 1 ? page * legacyPageSize : 0));
}

export class BlogHubList extends HTMLElement {
  connectedCallback() {
    this.cleanup?.();
    const entries = [...this.querySelectorAll('[data-hub-entry]')];
    const button = this.querySelector('[data-hub-more]');
    const status = this.querySelector('[data-hub-status]');
    if (!button || !status || entries.length === 0) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const ko = this.dataset.lang === 'ko';
    const legacySize = Number(this.dataset.pageSize) || 8;
    const initial = () => initialVisible(entries.length, desktop.matches,
      new URL(location.href).searchParams.get(this.dataset.pageParam), legacySize);
    const controller = new AbortController();
    const options = {signal: controller.signal};
    let visible = initial();
    let revealed = false;
    let auto = false;
    let observer;

    const render = () => {
      entries.forEach((entry, index) => { entry.hidden = index >= visible; });
      button.hidden = visible >= entries.length;
      if (button.hidden) observer?.disconnect();
    };
    const reveal = (manual) => {
      if (button.hidden) return;
      const previous = visible;
      visible = nextVisible(visible, desktop.matches, entries.length);
      revealed = true;
      render();
      status.textContent = ko ? (visible === entries.length ? '모든 글 표시' : visible + '편 표시 중, 총 ' + entries.length + '편')
        : (visible === entries.length ? 'All posts shown' : 'Showing ' + visible + ' of ' + entries.length + ' posts');
      if (manual) entries[previous]?.querySelector('a')?.focus({preventScroll:true});
    };
    const stopAuto = () => {auto = false; observer?.disconnect();};
    button.addEventListener('click', () => {
      reveal(true);
      if (!desktop.matches || button.hidden || auto || typeof IntersectionObserver === 'undefined') return;
      auto = true;
      observer ??= new IntersectionObserver(([entry]) => {
        if (!controller.signal.aborted && auto && desktop.matches && entry?.isIntersecting) reveal(false);
      }, {rootMargin:'0px 0px 48px 0px'});
      observer.observe(button);
    }, options);
    desktop.addEventListener('change', () => {
      stopAuto();
      visible = revealed ? Math.max(visible, initial()) : initial();
      render();
    }, options);
    window.addEventListener('popstate', () => {
      stopAuto(); revealed = false; visible = initial(); status.textContent = ''; render();
    }, options);
    this.cleanup = () => {stopAuto(); controller.abort();};
    render();
  }

  disconnectedCallback() { this.cleanup?.(); }
}
