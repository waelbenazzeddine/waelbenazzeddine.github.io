export interface EducationEntry {
  date: string;
  institution: string;
  detail: string;
  logo: string;
  logoAlt: string;
}

export const profile = {
  name: 'Wael Benazzeddine',
  role: 'Statistics, data science & machine learning',
  summary:
    'MSc Engineering student at ENSAI (Advanced Statistical Learning Theory & Applications).',
  about: [
    'I came to machine learning through mathematics. What drives my interest today is what we can actually build and understand with it.',
    "I'm in my second year at ENSAI (National School for Statistics and Information Analysis), pursuing an MSc-level Diplôme d'Ingénieur in Statistics, Data Science, and Engineering on the Advanced Statistical Learning Theory & Applications (ATPA) research track, after two years of MPSI/MP preparatory classes in mathematics, physics, and computer science.",
    "My coursework and reading center on convex optimization, especially first-order methods: when they converge, what sets their speed, and what happens when assumptions shift. I'm also drawn to measure-theoretic probability, causal inference, and understanding how machine learning models behave beyond their predictions.",
    "In Spring 2027, I'll spend an exchange semester at The University of Hong Kong (HKU) studying deep learning, image processing and computer vision, high-performance computing, and quantum information.",
    "Outside school, I tutor mathematics privately with Théorème Réussite (from middle school to undergraduate level) and write statistical and numerical software in Python, R, SQL, and TypeScript. I'm also fascinated by space, which is why this site takes its visual cues from the Moon.",
  ],
  availability:
    'Looking for a 2–3 month internship in Machine Learning, Data Science, or AI Research (June–August 2027), open to international relocation.',
  education: [
    {
      date: 'Jan – May 2027',
      institution: 'The University of Hong Kong (HKU)',
      detail:
        'Exchange semester — Deep Learning, Computer Vision, High-Performance Computing, Quantum Information',
      logo: '/assets/logo-hku.png',
      logoAlt: 'The University of Hong Kong crest',
    },
    {
      date: 'Sep 2025 – Jun 2028',
      institution: 'ENSAI',
      detail:
        'MSc in Statistics, Data Science & Engineering (ATPA research track) — Ranked 2nd out of 170 in Year 1 — Rennes, France',
      logo: '/assets/logo-ensai.svg',
      logoAlt: 'ENSAI emblem',
    },
    {
      date: 'Sep 2023 – Jun 2025',
      institution: 'Lycée Paul Cézanne',
      detail:
        'Classes Préparatoires MPSI / MP (Mathematics, Physics, Computer Science) — Aix-en-Provence, France',
      logo: '/assets/logo-cezanne.svg',
      logoAlt: 'Lycée Paul Cézanne emblem',
    },
  ] satisfies EducationEntry[],
  github: 'https://github.com/waelbenazzeddine',
  linkedin: 'https://www.linkedin.com/in/wael-benazzeddine/',
  cv: '/cv/' as string | null,
  cvPdf: '/assets/Wael_Benazzeddine_Resume_EN.pdf' as string | null,
  email: 'waelbenazzeddine@gmail.com' as string | null,
};
