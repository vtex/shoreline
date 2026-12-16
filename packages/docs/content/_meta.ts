export default {
  index: {
    title: 'Home',
    type: 'page',
    display: 'hidden',
    theme: {
      layout: 'full',
      // Nextra 4 still renders the TOC column on full-layout pages unless
      // it is turned off, which pushes the landing content to the left.
      toc: false,
      copyPage: false,
      timestamp: false,
    },
  },
  guides: {
    title: 'Guides',
    type: 'page',
  },
  components: {
    title: 'Components',
    type: 'page',
  },
  foundations: {
    title: 'Foundations',
    type: 'page',
  },
  'eng-onsite-2024': {
    display: 'hidden',
    theme: {
      sidebar: false,
      pagination: false,
      toc: false,
      breadcrumb: false,
    },
  },
}
