// The designs page on its own, for visitors who come to its address directly.
import '@fontsource/gloock';
import { designArchive } from '../content/designs.js';
import { createGallery } from './index.js';

document.title = designArchive.title;
const { pathname } = location;
// After a reload, going back can change the address without loading the landing page.
addEventListener('popstate', () => { if (location.pathname !== pathname) location.reload(); });

await document.fonts.load('60px Gloock');
const gallery = createGallery();
document.body.append(gallery.element);
gallery.enter({ id: location.hash.slice(1) });
