/* Progressive enhancement only. Navigation and content remain usable without JS. */
(() => {
  const menu = document.querySelector('[data-menu]');
  if (menu instanceof HTMLDetailsElement) {
    const summary = menu.querySelector('summary');
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.open) { menu.open = false; summary?.focus(); }
    });
    document.addEventListener('click', event => {
      if (menu.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    });
    menu.addEventListener('focusout', () => requestAnimationFrame(() => {
      if (!menu.contains(document.activeElement)) menu.open = false;
    }));
    menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { menu.open = false; }));
  }
  const form = document.querySelector('[data-email-draft]');
  if (!(form instanceof HTMLFormElement)) return;
  const requestedService = new URLSearchParams(location.search).get('service');
  const selector = form.querySelector('[name=service]');
  const serviceValues = {direction:'strategy',operations:'operations',positioning:'positioning'};
  if (selector instanceof HTMLSelectElement && requestedService && Object.hasOwn(serviceValues, requestedService)) selector.value = serviceValues[requestedService];
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const body = `Name: ${values.get('name')}\nEmail: ${values.get('email')}\nBusiness: ${values.get('business') || 'Not provided'}\nArea: ${values.get('service')}\n\n${values.get('message')}`;
    const link = document.querySelector('[data-draft-link]');
    const result = document.querySelector('[data-form-result]');
    if (!(link instanceof HTMLAnchorElement) || !(result instanceof HTMLElement)) return;
    link.href = `mailto:${form.dataset.recipient}?subject=${encodeURIComponent('A conversation about ' + values.get('service'))}&body=${encodeURIComponent(body)}`;
    result.hidden = false;
    result.focus();
  });
})();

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
