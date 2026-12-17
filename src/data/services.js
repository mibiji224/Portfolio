// What the site offers, and the evidence behind each claim. Every line here is drawn from the
// biodata in profile.jsx (projects, roles, certifications); nothing is invented. Edit freely.

export const POSITIONING = 'I design and build web applications from the interface down to the database, and I test what I ship.'

// tier: core (the first row) | more (the second row). Evidence comes from the projects table.
export const SERVICES = [
  {
    id: 'software', tier: 'core', title: 'Software development',
    blurb: 'Complete applications, built end to end and tested before they reach you.',
    delivers: ['Back ends, APIs and databases', 'Authentication, payments and integrations', 'QA and software testing', 'Documentation and handoff'],
    stack: ['Node.js', 'TypeScript', 'Python', 'PHP', 'PostgreSQL', 'MySQL', 'Supabase'],
    proof: ['XChange', 'AMHere', 'PM Hub'],
  },
  {
    id: 'web', tier: 'core', title: 'Web development',
    blurb: 'Responsive websites and web apps, from marketing pages to dashboards and marketplaces.',
    delivers: ['Full-stack web apps', 'Responsive, accessible sites', 'Admin tools and dashboards', 'Deployment on Vercel'],
    stack: ['Next.js', 'React', 'Tailwind CSS', 'Prisma', 'Vercel'],
    proof: ['BiteTrack', 'PM Hub', 'Meralyn Portfolio (client)'],
  },
  {
    id: 'frontend', tier: 'core', title: 'Frontend development',
    blurb: 'Interfaces that feel considered: fast, responsive and carefully animated.',
    delivers: ['React component systems', 'Design-to-code from Figma', 'Animation and interaction', 'Performance tuning'],
    stack: ['React', 'Vite', 'Tailwind CSS', 'GSAP', 'WebGL'],
    proof: ['This portfolio', 'Meralyn Portfolio (client)'],
  },
  {
    id: 'design', tier: 'more', title: 'UI/UX design',
    blurb: 'Interface design in Figma, from layout and visual system to developer handoff. My background in illustration shapes how I use colour, type and detail.',
    delivers: ['Wireframes and high-fidelity screens', 'Visual identity and design systems', 'Prototypes', 'Handoff the code can follow'],
    stack: ['Figma', 'Photoshop', 'Procreate', 'Canva'],
    proof: ['Mobile App UI Kit', 'This portfolio'],
    scope: 'Visual and interaction design. Formal user-research studies are not part of what I offer yet.',
  },
  {
    id: 'mobile', tier: 'more', title: 'Mobile app development',
    blurb: 'Cross-platform apps in Flutter, so web, iOS and Android come from one codebase.',
    delivers: ['Menus, carts and checkout flows', 'Maps and location pages', 'Forms and enquiries', 'One codebase for every platform'],
    stack: ['Flutter'],
    proof: ["Jerry's Pizza"],
  },
  {
    id: 'ai', tier: 'more', title: 'AI automation',
    blurb: 'AI features and automation that take repetitive work off your plate.',
    delivers: ['AI features inside web apps', 'LLM integrations', 'Workflow and data automation'],
    stack: ['Python', 'Genkit', 'Gemini', 'Anthropic SDK'],
    proof: ['XChange', 'JotMate (in progress)'],
  },
]

// which services each project demonstrates, keyed by lower-case title
export const PROJECT_TAGS = {
  xchange: ['Software development', 'Web development', 'AI automation'],
  amhere: ['Software development', 'Web development'],
  bitetrack: ['Web development', 'Frontend development'],
  'personal portfolio': ['Frontend development', 'UI/UX design'],
  "jerry's pizza": ['Mobile app development', 'Software development'],
  'pm hub': ['Software development', 'Web development', 'Frontend development'],
  'meralyn portfolio': ['Frontend development', 'Web development'],
  jotmate: ['AI automation', 'Software development', 'Web development'],
}

export const PROCESS = [
  { n: '01', title: 'Scope', text: 'We turn a rough idea into a clear plan: what gets built, in what order, and what done looks like.' },
  { n: '02', title: 'Build', text: 'Small, reviewable steps, so you see working software early and often, not at the end.' },
  { n: '03', title: 'Test', text: 'Quality assurance on every build before it reaches you. This comes from real QA work on live apps.' },
  { n: '04', title: 'Hand off', text: 'Documented, deployed and explained, so the project keeps running without me.' },
]

export const STACK = [
  { group: 'Frontend', items: ['HTML', 'CSS', 'JavaScript', 'React', 'Next.js', 'Vite', 'Tailwind CSS', 'Bootstrap'] },
  { group: 'Backend', items: ['Node.js', 'Python', 'PHP', 'Java', 'REST APIs'] },
  { group: 'Data', items: ['PostgreSQL', 'MySQL', 'MongoDB', 'Firebase', 'Supabase', 'Prisma'] },
  { group: 'AI', items: ['Genkit', 'Python'] },
  { group: 'Design', items: ['Figma', 'Photoshop', 'Procreate', 'Blender', 'Canva'] },
  { group: 'Tooling', items: ['Git', 'GitHub', 'VS Code', 'Vercel', 'Google Analytics 4'] },
]

export const ABOUT =
  'I\u2019m Desiree Soronio, a software developer who builds web applications and the interfaces around them. ' +
  'I\u2019m also a visual artist: three years of commissioned illustration shaped how I design. ' +
  'I\u2019ve run operations and projects at a tech startup, so I scope clearly, communicate plainly and finish what I start.'

// the supplementary skills: shown small, as the reason projects run smoothly
export const ALSO_BRINGS = [
  'Operations and project management',
  'Executive assistance',
  'Team leadership (student government president, 2024)',
  'Social media and content',
]
