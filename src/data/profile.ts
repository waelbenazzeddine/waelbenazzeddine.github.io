export const profile = {
  name: 'Wael Benazzeddine',
  role: 'Statistics & machine learning',
  summary: 'Engineering student at ENSAI.',
  about: [
    "I'm in my second year at ENSAI, studying advanced statistical learning in the research track.",
    "I'm interested in convex optimization and in understanding how machine learning models work. From January to May 2027, I'll be on exchange at The University of Hong Kong.",
  ],
  availability:
    'Looking for a research or ML internship of 9–11 weeks between June and August 2027.',
  education: [
    {
      date: 'Jan – May 2027',
      institution: 'The University of Hong Kong',
      detail: 'Upcoming exchange semester',
    },
    {
      date: 'Current',
      institution: 'ENSAI',
      detail: 'Statistics and data science engineering programme',
    },
    {
      date: 'Before ENSAI',
      institution: 'CPGE MPSI / MP',
      detail: 'Mathematics and physics',
    },
  ],
  tutoring: 'Mathematics tutoring',
  github: 'https://github.com/waelbenazzeddine',
  linkedin: 'https://www.linkedin.com/in/wael-benazzeddine/',
  // Publish only after authorization. The GitHub account email is not a public contact source.
  cv: null as string | null,
  email: null as string | null,
};
