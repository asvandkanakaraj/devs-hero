// All words and images of the Featured works section and its pages. Shaped like
// HomeFeaturedWorks in the main site, so it can move there as it is.

// PLACEHOLDER ART: public domain posters from the WPA Federal Art Project (1936-43), Wikimedia Commons.
// Replace with the club's own: portrait, 700 x 1000, in public/works/. [title, what it shows, source]
const posters = [
  ['American Painting', 'Stars and red and white stripes forming an arch', 'https://commons.wikimedia.org/wiki/File:51st_annual_exhibition_-_American_painting_and_sculpture_-_The_Art_Institute_of_Chicago_LCCN98510009.jpg'],
  ['Brookfield Zoo', 'A giant panda on green waves', 'https://commons.wikimedia.org/wiki/File:Visit_the_Brookfield_Zoo_by_the_%22L%22_LCCN95514304.jpg'],
  ['Alison\'s House', 'A red quill standing in an inkwell', 'https://commons.wikimedia.org/wiki/File:%22Alison%27s_house%22_by_Susan_Glaspell_LCCN98516951.jpg'],
  ['Athletics', 'A blue figure throwing a ball', 'https://commons.wikimedia.org/wiki/File:Athletics-W.P.A._recreation_project,_Dist._No._2_LCCN98510129.jpg'],
  ['The Fortune Teller', 'A playing card queen and red hearts', 'https://commons.wikimedia.org/wiki/File:The-Fortune-Teller-Poster.jpg'],
  ['Exhibit', 'An eye inside an open hand on blue', 'https://commons.wikimedia.org/wiki/File:Exhibit_LCCN98517443.jpg'],
  ['Amateur Contest', 'A singer in a long pink dress', 'https://commons.wikimedia.org/wiki/File:Amateur_contest,_July_23rd_-_Du_Page_County_centennial,_Warrenville_LCCN98510091.jpg'],
  ['See America', 'Pink mountains and tepees in Montana', 'https://commons.wikimedia.org/wiki/File:1938_poster_See_America_Welcome_to_Montana_United_States_Travel_Bureau_(cropped).jpg'],
  ['Model Yacht Races', 'White paper sails on bright blue', 'https://commons.wikimedia.org/wiki/File:Model_yacht_and_motor_boat_races_LCCN98513938.jpg'],
  ['Sand Modeling', 'Two children building a sand hill', 'https://commons.wikimedia.org/wiki/File:Sand_modeling_LCCN98513532.jpg'],
  ['Eat Fruit', 'A bunch of grapes and an apple made of circles', 'https://commons.wikimedia.org/wiki/File:Eat_fruit_-_be_healthy_LCCN98513528.jpg'],
  ['44th Annual Exhibition', 'The Chicago skyline against a yellow sky', 'https://commons.wikimedia.org/wiki/File:44th_annual_exhibition_by_artists_of_Chicago_and_vicinity-The_Art_Institute_of_Chicago_LCCN98509666.jpg'],
  ['Zoo Information', 'Two hippos on a green map', 'https://commons.wikimedia.org/wiki/File:Information_-_Brookfield_Zoo_LCCN96501239.jpg'],
  ['Magicians Contest', 'A magician in blue with a trident', 'https://commons.wikimedia.org/wiki/File:Amateur_magicians_contest,_Roosevelt_Playground_LCCN98513457.jpg'],
  ['4 Unit Exhibition', 'A large red and white number four', 'https://commons.wikimedia.org/wiki/File:%224%22_unit_exhibition_-_paintings,_prints,_sculpture,_murals_LCCN98513641.jpg'],
  ['Back to Work', 'A reader holding up a book against a blue sky', 'https://commons.wikimedia.org/wiki/File:September_-_back_to_work_-_back_to_school_-_back_to_BOOKS_LCCN98509757.jpg'],
  ['An Orderly Line', 'A long queue winding towards blue buildings', 'https://commons.wikimedia.org/wiki/File:An_orderly_line_is_a_safe_line!_LCCN98516617.jpg'],
  ['Story Hour', 'A mother and child drawn in flowing ribbons', 'https://commons.wikimedia.org/wiki/File:Story_hour_LCCN98513534.jpg'],
  ['Illinois Symphony', 'A tall black music note on yellow and grey', 'https://commons.wikimedia.org/wiki/File:Illinois_symphony_orchestra_LCCN98507726.jpg'],
  ['Back to Books', 'A parent and child hurrying to school', 'https://commons.wikimedia.org/wiki/File:September._Back_to_work-back_to_school,_back_to_books_LCCN98509570.jpg'],
  ['Oil Paintings', 'Brushes and a palette in soft shapes', 'https://commons.wikimedia.org/wiki/File:Exhibition_of_oil_paintings_by_artists_in_the_easel_division_of_the_W.P.A._Federal_Art_Project_at_the_W.P.A._Federal_Art_Project_Gallery_LCCN98513588.jpg'],
  ['Doll and Buggy Parade', 'A girl in yellow pushing a doll\'s pram', 'https://commons.wikimedia.org/wiki/File:Doll_%26_buggy_parade-W.P.A_recreation_project,_Dist._No._2_LCCN98509759.jpg'],
  ['Composers\' Forum', 'A red treble clef behind lines of text', 'https://commons.wikimedia.org/wiki/File:The_second_series_of_the_composers%27_forum_LCCN98514537.jpg'],
  ['Story Hour Club', 'Children riding a flying book', 'https://commons.wikimedia.org/wiki/File:A_trip_around_the_world_at_story_hour_time_LCCN98513545.jpg'],
];

export const works = {
  title: 'Featured works',

  // The big lettering in the scene.
  opening: { lines: ['Featured', 'Works'], sizes: [1, 1], font: 'Gloock', color: '#f5f5f3', width: 23, position: [0, 0.2, -8] },

  rocks: [
    { position: [-10.5, 3.5, -3], rotation: [0.2, 0.3, 0.1], scale: 0.8 },
    { position: [9.4, -4.2, 2], rotation: [0.9, 1.6, -0.5], scale: 0.7 },
    { position: [3.5, 6.2, -6], rotation: [0.5, 1.1, 0.9], scale: 0.5 },
    { position: [-5.5, -6.5, -2], rotation: [1.5, 0.3, 0.7], scale: 0.45 },
    { position: [8, -13, -5], rotation: [0.7, 2, -0.4], scale: 0.6 },
    { position: [-9, -16, -6], rotation: [1.1, 0.2, 1.2], scale: 0.7 },
  ],

  designs: {
    headline: ['Designs', 'in motion'],
    line: 'Posters, identities and type, drawn for every event we run.',
    cta: { label: 'Explore more', href: '/gallery/designs/' },
    items: posters.map(([title, alt, source], i) => {
      const id = `poster-${String(i + 1).padStart(2, '0')}`;
      return { id, title, source, image: { url: `/works/${id}.webp`, alt, width: 700, height: 1000 } };
    }),
  },
};
