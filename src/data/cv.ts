export interface CvEducation {
  institution: string;
  subtitle: string;
  location: string;
  period: string;
  logo: string;
  logoAlt: string;
  highlights: string[];
  coursework?: string;
  courseworkLabel?: string;
}

export interface CvProject {
  title: string;
  period: string;
  href?: string;
  note?: string;
  bullets: string[];
}

export interface CvExperience {
  role: string;
  organization: string;
  location: string;
  period: string;
  bullets: string[];
}

export interface CvSkillItem {
  name: string;
  detail?: string;
}

export interface CvSkillGroup {
  label: string;
  items: CvSkillItem[];
}

export interface CvLanguage {
  name: string;
  level: string;
  certifications?: string[];
}

export const cv = {
  summary:
    'Second-year MSc engineering student at ENSAI on the Advanced Statistical Learning Theory & Applications research track, focusing on statistics, data science, and machine learning. Looking for a 2–3 month internship in Machine Learning, Data Science, or AI Research (June–August 2027), open to international relocation.',
  education: [
    {
      institution:
        'ENSAI — National School for Statistics and Information Analysis',
      subtitle:
        "Diplôme d'Ingénieur (MSc-level degree) in Statistics, Data Science, and Engineering",
      location: 'Rennes, France',
      period: 'Sep 2025 – Jun 2028',
      logo: '/assets/logo-ensai.svg',
      logoAlt: 'ENSAI emblem',
      highlights: [
        'Ranked 2nd out of 170 students in Year 1.',
        'Selected for the Advanced Statistical Learning Theory & Applications research track (ATPA).',
      ],
      coursework:
        'Machine Learning (Supervised Learning, Advanced Regression and Generalized Linear Models), First-Order Methods in Convex Optimization, Signal Processing, Econometrics and Causal Inference, Time Series, Statistical Inference, Measure-Theoretic Probability, Algorithms and Complexity.',
    },
    {
      institution: 'The University of Hong Kong (HKU)',
      subtitle: 'Exchange Semester',
      location: 'Hong Kong',
      period: 'Jan 2027 – May 2027',
      logo: '/assets/logo-hku.png',
      logoAlt: 'The University of Hong Kong crest',
      highlights: [],
      coursework:
        'Introduction to Deep Learning, Image Processing and Computer Vision, Applied High-Performance Computing and Parallel Programming, Quantum Information and Computation.',
      courseworkLabel: 'Planned coursework',
    },
    {
      institution: 'Lycée Paul Cézanne',
      subtitle: 'Classes Préparatoires MPSI / MP',
      location: 'Aix-en-Provence, France',
      period: 'Sep 2023 – Jun 2025',
      logo: '/assets/logo-cezanne.svg',
      logoAlt: 'Lycée Paul Cézanne emblem',
      highlights: [
        'Two-year intensive program in mathematics, physics, and computer science preparing for French engineering school entrance exams.',
      ],
    },
  ] satisfies CvEducation[],
  projects: [
    {
      title: 'Taharri — Historical Zakat Calculator',
      period: 'Dec 2026',
      href: '/projects/taharri/',
      note: 'Calculation rules await independent scholarly review.',
      bullets: [
        'Built a framework to estimate historical zakat from incomplete financial records using interpolation, scenario comparison, and sensitivity analysis.',
        'Implemented a multilingual, multi-currency TypeScript web app with historical exchange rates, precious metal prices, and automated tests.',
      ],
    },
    {
      title: 'Statistical Analysis of Educational Inequality in OECD Countries',
      period: 'Dec 2025 – May 2026',
      bullets: [
        'Analyzed PISA 2022 data from 295,000+ students across 37 OECD countries in R, finding a 93-point math gap between extreme socio-economic quartiles and showing cultural capital predicts scores better than overall socio-economic status.',
        'Used variance decomposition to show 91% of score disparities occur within countries, then applied PCA and hierarchical clustering to group education systems into four profiles across performance and equity.',
      ],
    },
    {
      title: 'Sports Competition Management Application — Python',
      period: 'Jan 2026 – May 2026',
      bullets: [
        'Built an object-oriented Python application for CSV import, tournament scheduling, and athlete performance statistics.',
        'Designed the class architecture in PlantUML and wrote pytest suites with mock datasets to verify the logic and data integrity.',
      ],
    },
    {
      title: 'Numerical Modeling of Carbon-Nanotube Composites',
      period: '2024 – 2025',
      bullets: [
        'Wrote discrete-lattice and continuous-medium Python simulations of electrical conductivity, using graph theory to model quantum tunneling.',
        'Manufactured composite samples and compared measured conductivity against the simulations.',
      ],
    },
  ] satisfies CvProject[],
  experience: [
    {
      role: 'Mathematics Tutor',
      organization: 'Théorème Réussite',
      location: 'Remote',
      period: 'Oct 2025 – Present',
      bullets: [
        'Teach individualized mathematics lessons to three students, from middle school to second-year undergraduate management (L2).',
        'Identify gaps, plan targeted exercises, and follow progress; helped a Grade 8 student raise their average from 12/20 to 16/20.',
      ],
    },
  ] satisfies CvExperience[],
  skills: [
    {
      label: 'Programming',
      items: [
        { name: 'Python', detail: 'OOP, algorithms, data structures' },
        { name: 'R' },
        { name: 'SQL' },
      ],
    },
    {
      label: 'Methods',
      items: [
        { name: 'Machine Learning', detail: 'supervised & unsupervised' },
        { name: 'Convex Optimization', detail: 'first-order methods' },
        { name: 'Statistical & Causal Inference' },
        { name: 'Regression & GLMs' },
        { name: 'Time Series' },
        { name: 'PCA & Clustering' },
        { name: 'Numerical Simulation' },
      ],
    },
    {
      label: 'Tools',
      items: [
        { name: 'Git' },
        { name: 'PostgreSQL' },
        { name: 'LaTeX' },
        { name: 'Quarto' },
        { name: 'PlantUML' },
        { name: 'pytest' },
      ],
    },
  ] satisfies CvSkillGroup[],
  languages: [
    {
      name: 'English',
      level: 'C1',
      certifications: ['TOEIC 990/990', 'IELTS 7.5'],
    },
    {
      name: 'French',
      level: 'Native',
    },
    {
      name: 'Spanish',
      level: 'Intermediate',
    },
  ] satisfies CvLanguage[],
};
