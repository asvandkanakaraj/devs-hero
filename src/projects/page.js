// The page with all projects on its own, for visitors who come to its address directly.
import '@fontsource/gloock';
import { projects } from '../content/projects.js';
import { createList } from './list.js';
import { createScene } from './scene.js';

document.title = projects.title;
const { pathname } = location;
// After a reload, going back can change the address without loading the landing page.
addEventListener('popstate', () => { if (location.pathname !== pathname) location.reload(); });

const list = createList({ page: true });
document.body.append(list.section);
if (list.inScene) document.fonts.load('60px Gloock').then(() => createScene(list));
