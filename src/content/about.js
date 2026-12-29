// About us: all text, photos and founders. Everything here is a placeholder: replace it with the real thing.
// The photos are public domain pictures from NASA, the portraits are drawn.
const photo = (n, width, height, alt) => ({ url: `/about/photo-${n}.webp`, width, height, alt });

export const about = {
  title: 'About us',
  // Two or three sentences, about 35 words at most. It is set large and is the first thing people read.
  mission: 'We learn by building. We make real things for real people, break them, and fix them together. Nobody here starts out as an expert.',

  // 5 to 14 photos of any shape; they are never cropped. The first three are large, the next five medium, the
  // rest small. `rank: 'lead' | 'support' | 'small'` on a photo overrides that.
  photos: [
    photo('01', 960, 540, 'Two students assembling a small machine'),
    photo('02', 540, 960, 'The underside of a student-built rover'),
    photo('03', 640, 640, 'A team working on a robot on the floor'),
    photo('04', 960, 1228, 'People taking notes at a row of screens'),
    photo('05', 960, 640, 'Robots and teams at a competition'),
    photo('06', 960, 540, 'Two students fixing a wheel'),
    photo('07', 960, 400, 'Students lifting a drum onto a robot'),
    photo('08', 960, 640, 'A student wiring a rover'),
    photo('09', 960, 1440, 'Two people reading a long printout'),
    photo('10', 960, 380, 'A control room full of screens'),
  ],

  // Switched off for now: a new design for the founders comes later. To bring this one back, uncomment both and
  // set --about-scroll in works/works.css to 200vh.
  // The giant word is `display`, or the first name. Long ones break into two lines at a space or hyphen.
  // front: which of its letters (0 = first) pass in front of the portrait. Left out, they alternate.
  // cutout: true for portraits with a transparent background; other photos appear as a sheet of paper.
  founders: [
    // {
    //   name: 'Founder One', display: 'Founder', roles: ['Founder', 'Software developer'],
    //   note: 'Placeholder note. I wanted a room where nobody had to ask permission to build something.',
    //   portrait: { url: '/about/founder-1.webp', width: 800, height: 1000, cutout: true, alt: 'Drawn placeholder portrait' },
    // },
    // {
    //   name: 'Second Name', display: 'Second', roles: ['Co-founder', 'CEO'],
    //   note: 'Placeholder note. The best thing we ever made here is each other’s confidence.',
    //   portrait: { url: '/about/founder-2.webp', width: 800, height: 1000, cutout: true, alt: 'Drawn placeholder portrait' },
    // },
  ],
};
