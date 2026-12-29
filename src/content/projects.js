// All words and images of the Projects section. PLACEHOLDERS: the four projects and their pictures are invented.
// Replace the pictures with screenshots of the real landing pages: 16:9, 1600 x 900, in public/projects/.
//
// `href` is where "View case study" leads. While it is null the button is shown but does nothing, because the
// case study pages do not exist yet. The same goes for `all`.
const image = (name, alt) => ({ url: `/projects/${name}.webp`, alt, width: 1600, height: 900 });

export const projects = {
  title: 'Projects',
  line: 'Websites and tools we built because somebody needed them.',
  caseStudy: 'View case study',
  all: { label: 'See all projects', href: null },
  // Paper and text colours of the tech labels, used in turn over the whole page. No colour repeats inside a card
  // with up to ten labels.
  labelColours: [
    ['#5fa9c6', '#111111'], ['#a7131b', '#f5f5f3'], ['#f0b429', '#111111'], ['#27407a', '#f5f5f3'], ['#e9a3b4', '#111111'],
    ['#2b6349', '#f5f5f3'], ['#e2692b', '#111111'], ['#f5f5f3', '#111111'], ['#b9a3e3', '#111111'], ['#a9d3b0', '#111111'],
  ],
  items: [
    {
      id: 'seatmap', name: 'Seatmap', href: null,
      description: 'Shows every free desk in the library, so nobody walks four floors to find one.',
      stack: ['Next.js', 'FastAPI', 'PostgreSQL', 'Redis'],
      image: image('seatmap', 'Seatmap landing page: a dark green library plan with free seats in lime'),
    },
    {
      id: 'tiffin', name: 'Tiffin', href: null,
      description: 'Puts the hostel menu on your phone and lets the people who eat it rate it.',
      stack: ['React Native', 'Supabase', 'TypeScript'],
      image: image('tiffin', 'Tiffin landing page: three plates of food on yellow, seen from above'),
    },
    {
      id: 'busline', name: 'Busline', href: null,
      description: 'Tracks every college bus and tells you when to leave the canteen.',
      stack: ['React', 'Go', 'MQTT', 'MapLibre'],
      image: image('busline', 'Busline landing page: bus routes in blue, red and black, drawn like a transit map'),
    },
    {
      id: 'marginalia', name: 'Marginalia', href: null,
      description: 'Turns photos of handwritten notes into pages you can search.',
      stack: ['Python', 'PyTorch', 'Next.js'],
      image: image('marginalia', 'Marginalia landing page: a sheet of handwritten notes with one phrase marked in yellow'),
    },
  ],
};
