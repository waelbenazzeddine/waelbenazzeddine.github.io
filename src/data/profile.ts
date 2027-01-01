export const profile = {
  name: 'Wael Benazzeddine',
  role: 'Statistics & machine learning',
  summary: 'Engineering student at ENSAI.',
  about: [
    "I'm in my second year at ENSAI, an engineering school in France specialising in statistics and data science. I chose the research track in advanced statistical learning after two years of preparatory classes in mathematics and physics.",
    "Convex optimization is one of the subjects I've enjoyed most at ENSAI. I'm particularly interested in first-order methods: when they converge, what determines their speed, and what happens when the assumptions behind them change. I'd also like to understand how we can interpret machine learning models beyond simply looking at their predictions.",
    "I'll spend the spring semester of 2027 at The University of Hong Kong, where I plan to study deep learning and high-performance computing. I'm looking forward to approaching machine learning from the computational side as well as the mathematical one.",
    "Outside of school, I teach mathematics privately, from middle school to undergraduate level. I'm also fascinated by space, which is why this site takes its visual cues from the Moon.",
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
  github: 'https://github.com/waelbenazzeddine',
  linkedin: 'https://www.linkedin.com/in/wael-benazzeddine/',
  // Publish only after authorization. The GitHub account email is not a public contact source.
  cv: null as string | null,
  email: null as string | null,
};
