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
