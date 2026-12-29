// All words and images of the Projects section and of the page with all projects. PLACEHOLDERS: the projects and their pictures are invented.
// Replace the pictures with screenshots of the real landing pages: 16:9, 1600 x 900, in public/projects/.
//
// `href` is where "View case study" leads. While it is null the button is shown but does nothing, because the
// case study pages do not exist yet.
const image = (name, alt) => ({ url: `/projects/${name}.webp`, alt, width: 1600, height: 900 });

export const projects = {
  title: 'Projects',
  line: 'Websites and tools we built because somebody needed them.',
  caseStudy: 'View case study',
  // The landing page shows the first of them, the page shows all.
  featured: 4,
  all: { label: 'See all projects', href: '/gallery/projects/' },
  back: { label: 'Back to featured works', href: '/#projects' },
  // After the last project: to where the section ends on the landing page.
  onward: { label: 'Continue to scroll', href: '/#projects-end' },
  count: 'projects', // read out after the number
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
    {
      id: 'quorum', name: 'Quorum', href: null,
      description: 'Counts student council votes live, in front of everyone who cast one.',
      stack: ['Svelte', 'Node.js', 'PostgreSQL'],
      image: image('quorum', 'Quorum landing page: a half circle of seats in red and black on cream'),
    },
    {
      id: 'lostbox', name: 'Lostbox', href: null,
      description: 'Brings lost umbrellas, keys and bottles back to whoever left them behind.',
      stack: ['Flutter', 'Firebase'],
      image: image('lostbox', 'Lostbox landing page: a blue umbrella, a yellow key and a green bottle on pink'),
    },
    {
      id: 'tempo', name: 'Tempo', href: null,
      description: 'Books the music room and keeps the whole band on one metronome.',
      stack: ['Vue', 'Rust', 'WebAssembly'],
      image: image('tempo', 'Tempo landing page: broken orange rings on black'),
    },
    {
      id: 'nightwatch', name: 'Nightwatch', href: null,
      description: 'Spots lab machines that were left running overnight.',
      stack: ['Python', 'InfluxDB', 'Grafana'],
      image: image('nightwatch', 'Nightwatch landing page: a dark building with a few lit windows at night'),
    },
    {
      id: 'pastpaper', name: 'Pastpaper', href: null,
      description: 'Sorts ten years of exam papers by the topic each question asks about.',
      stack: ['Django', 'Elasticsearch', 'Celery'],
      image: image('pastpaper', 'Pastpaper landing page: a fan of coloured exam papers on mint'),
    },
    {
      id: 'crosswind', name: 'Crosswind', href: null,
      description: 'Reads the weather from a station we built on the college roof.',
      stack: ['Arduino', 'Rust', 'D3.js'],
      image: image('crosswind', 'Crosswind landing page: white and red wind lines flowing round a dial on blue'),
    },
    {
      id: 'baseline', name: 'Baseline', href: null,
      description: 'Finds a free court and somebody to play against.',
      stack: ['SvelteKit', 'SQLite'],
      image: image('baseline', 'Baseline landing page: a green tennis court from above on terracotta'),
    },
    {
      id: 'relay', name: 'Relay', href: null,
      description: 'Passes hackathon entries to the judges and adds up their scores.',
      stack: ['Angular', 'Spring Boot', 'MySQL', 'Docker'],
      image: image('relay', 'Relay landing page: coloured score bars on white'),
    },
  ],
};
