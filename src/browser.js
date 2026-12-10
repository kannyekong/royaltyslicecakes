(() => {
  const dialog = document.querySelector('[data-viewer]');
  if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== 'function') return;

  const links = [...document.querySelectorAll('a[data-lightbox]')];
  const image = dialog.querySelector('[data-viewer-image]');
  const caption = dialog.querySelector('[data-viewer-caption]');
  const counter = dialog.querySelector('[data-viewer-count]');
  let visibleLinks = [];
  let currentIndex = 0;
  let trigger = null;
  let previousOverflow = '';

  const render = () => {
    const link = visibleLinks[currentIndex];
    if (
      !link ||
      !(image instanceof HTMLImageElement) ||
      !(caption instanceof HTMLElement) ||
      !(counter instanceof HTMLElement)
    )
      return;
    image.src = link.href;
    image.alt = link.dataset.alt || link.querySelector('img')?.alt || '';
    caption.textContent = link.dataset.caption || image.alt;
    counter.textContent = `Image ${currentIndex + 1} of ${visibleLinks.length}`;
  };

  links.forEach((link) =>
    link.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      visibleLinks = links.filter((item) => !item.closest('[data-filter-item]')?.hidden);
      currentIndex = visibleLinks.indexOf(link);
      trigger = link;
      render();
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      dialog.showModal();
    }),
  );

  const step = (direction) => {
    currentIndex = (currentIndex + direction + visibleLinks.length) % visibleLinks.length;
    render();
  };

  dialog.querySelector('[data-viewer-prev]')?.addEventListener('click', () => step(-1));
  dialog.querySelector('[data-viewer-next]')?.addEventListener('click', () => step(1));
  dialog.querySelector('[data-viewer-close]')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    trigger?.focus();
  });
})();
