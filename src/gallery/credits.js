// The panel beside an opened poster: title, designer, year, tools, summary, and the two buttons.
import { letters, typed, words } from './reveal.js';

export function createCredits(labels, { onClose }) {
  const element = document.createElement('div');
  element.className = 'credits';
  element.hidden = true;
  element.innerHTML = `
    <div class="credits-panel" role="dialog" aria-modal="true" aria-labelledby="credits-title">
      <img class="credits-picture" hidden />
      <h2 id="credits-title"></h2>
      <dl><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div></dl>
      <p></p>
      <div class="credits-buttons"><button class="ink-button" type="button"></button><button class="ink-button is-plainer" type="button"></button></div>
    </div>
    <button class="credits-full" type="button" hidden><img /></button>`;
  const $ = (selector) => element.querySelector(selector);
  const panel = $('.credits-panel'), picture = $('.credits-picture'), full = $('.credits-full');
  const [viewFull, close] = element.querySelectorAll('.credits-buttons button');
  const terms = element.querySelectorAll('dt'), details = element.querySelectorAll('dd');
  [labels.designer, labels.year, labels.tools].forEach((label, i) => { terms[i].textContent = label; });
  viewFull.textContent = labels.viewFull;
  close.textContent = labels.close;
  full.ariaLabel = labels.close;
  let item = null, hiding = 0;

  const showFull = () => {
    const { url, full: large, alt } = item.image;
    Object.assign(full.querySelector('img'), { src: large ?? url, alt });
    full.hidden = false;
    panel.inert = true;
    full.focus();
  };
  const hideFull = () => {
    full.hidden = true;
    panel.inert = false;
    viewFull.focus();
  };
  viewFull.addEventListener('click', showFull);
  full.addEventListener('click', hideFull);
  close.addEventListener('click', () => onClose());
  element.addEventListener('click', (event) => { if (event.target === element) onClose(); });
  addEventListener('keydown', (event) => {
    if (!item) return;
    if (event.key === 'Escape') { event.preventDefault(); if (full.hidden) onClose(); else hideFull(); }
    if (event.key === 'Tab' && full.hidden) {
      // Keep the keyboard inside the dialog.
      const [first, final] = [viewFull, close];
      if (event.shiftKey ? document.activeElement === first : document.activeElement === final) { event.preventDefault(); (event.shiftKey ? final : first).focus(); }
    } else if (event.key === 'Tab') event.preventDefault();
  });

  return {
    element,
    show(next, withPicture) {
      clearTimeout(hiding);
      item = next;
      letters($('h2'), item.title);
      [item.designer, item.year, item.tools.join(', ')].forEach((text, i) => typed(details[i], text));
      words($('.credits-panel > p'), item.summary);
      picture.hidden = !withPicture;
      if (withPicture) Object.assign(picture, { src: item.image.url, alt: item.image.alt });
      element.hidden = false;
      panel.inert = false;
      element.getBoundingClientRect(); // so the reveal starts from its hidden state
      element.classList.add('is-shown');
      close.focus({ preventScroll: true });
    },
    hide() {
      item = null;
      full.hidden = true;
      element.classList.remove('is-shown');
      hiding = setTimeout(() => { element.hidden = true; }, 350);
    },
  };
}
