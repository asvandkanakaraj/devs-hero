// Text reveals. Each splits its text into pieces for CSS to animate (see gallery.css); screen readers get
// the whole text at once.
function split(element, text, pieces, kind) {
  const shown = document.createElement('span');
  shown.className = `reveal reveal-${kind}`;
  shown.ariaHidden = 'true';
  let word;
  pieces.forEach((piece, i) => {
    // Lines may only break between words, never between the letters of one.
    if (kind === 'words' || i === 0 || pieces[i - 1] === ' ') { word = document.createElement('b'); shown.append(word, kind === 'words' ? ' ' : ''); }
    const mask = document.createElement('span'), inner = document.createElement('span');
    inner.textContent = piece;
    inner.style.setProperty('--i', i);
    mask.append(inner);
    word.append(mask);
  });
  element.replaceChildren(shown, Object.assign(document.createElement('span'), { className: 'sr-only', textContent: text }));
}
// Letters climb out of a slot, one after another.
export const letters = (element, text) => split(element, text, [...text], 'letters');
// Words rise and fade in.
export const words = (element, text) => split(element, text, text.split(' '), 'words');
// Characters appear as if typed.
export const typed = (element, text) => split(element, text, [...text], 'typed');
