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

export interface CvSkillGroup {
  label: string;
  items: string;
}

export const cv = {
  location: 'Avignon, France',
  summary:
    'Second-year MSc engineering student at ENSAI specializing in statistics, data science, and machine learning (Advanced Statistical Learning Theory & Applications research track). Seeking a 2–3 month internship in Machine Learning, Data Science, or AI Research from June to August 2027, open to international relocation.',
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
        'Two-year intensive program in mathematics, physics, and computer science preparing for French engineering school entrance examinations.',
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
        'Designed a framework for estimating historical zakat liabilities from incomplete financial records using interpolation, scenario analysis, and sensitivity analysis.',
        'Built a multilingual, multi-currency TypeScript web application with historical exchange rates, precious metal prices, and automated tests.',
      ],
    },
    {
      title: 'Statistical Analysis of Educational Inequality in OECD Countries',
      period: 'Dec 2025 – May 2026',
      bullets: [
        'Analyzed PISA 2022 data on 295,000+ students across 37 OECD countries in R using inferential and multivariate statistics; quantified a 93-point mathematics gap between socio-economic quartiles and identified cultural capital as a stronger predictor than overall socio-economic status.',
        'Used variance decomposition to attribute 91% of performance disparities to within-country differences, and applied PCA and hierarchical clustering to identify four educational-system profiles balancing academic excellence and social equity.',
      ],
    },
    {
      title: 'Sports Competition Management Application — Python',
      period: 'Jan 2026 – May 2026',
      bullets: [
        'Developed an object-oriented Python application for CSV import, tournament management, and athlete performance statistics.',
        'Designed the class architecture in PlantUML and used pytest with mock datasets to verify algorithmic logic and data integrity.',
      ],
    },
    {
      title: 'Numerical Modeling of Carbon-Nanotube Composites',
      period: '2024 – 2025',
      bullets: [
        'Built discrete-lattice and continuous-medium Python simulations of electrical conductivity using graph theory to model quantum tunneling.',
        'Manufactured composite samples and compared experimental measurements against model predictions.',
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
        'Deliver individualized mathematics instruction to three students, from middle school to second-year undergraduate management (L2).',
        "Diagnose learning gaps, design targeted lessons, and track outcomes; raised one Grade 8 student's average from 12/20 to 16/20.",
      ],
    },
  ] satisfies CvExperience[],
  skills: [
    {
      label: 'Programming',
      items:
        'Python (OOP, algorithms, data structures, recursion), R, SQL, TypeScript',
    },
    {
      label: 'Methods',
      items:
        'Machine learning (supervised & unsupervised), first-order convex optimization, regression & GLMs, statistical & causal inference, time series, PCA & hierarchical clustering, numerical simulation',
    },
    {
      label: 'Tools',
      items: 'Git, PostgreSQL, LaTeX, Quarto, PlantUML, pytest',
    },
    {
      label: 'Languages',
      items:
        'French (native); English (C1 — TOEIC 990/990, IELTS Academic Band 7.5); Spanish (intermediate)',
    },
  ] satisfies CvSkillGroup[],
};
