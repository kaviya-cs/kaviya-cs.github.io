/* =========================================================
   CONTENT — edit this file to update the site.

   Anything starting with "TODO:" shows as a yellow note when you
   preview on your own computer, and is hidden on the live site.
   Replace each TODO with real information before deploying.

   Images are optional. If a file is missing, the site falls back
   gracefully. Recommended: PNG/JPG under ~300 KB, 1600px wide max.
   ========================================================= */

window.SITE = {

  /* ---------- Selected work (opens a full case study) ---------- */
  projects: [
    {
      id: 'sentinel',
      title: 'ANEXT Sentinel',
      kind: '2nd place · AntSpark AI for Good Buildathon',
      year: '2026',
      oneLiner: 'An AI that argues both sides, so a human can make the call.',
      problem: 'Officers onboarding cross-border small businesses have to judge risk, often from incomplete information. An AI that gives one risk score hides its reasoning.',
      what: 'An AI assistant that helps officers assess SME onboarding applications. It scores risk using two competing hypotheses, each with a confidence level, and keeps a human review step before any decision.',
      did: [],
      decisions: [
        ['Two hypotheses instead of one score', 'Showing the case for "low risk" and "high risk" side by side lets the officer see what the AI noticed, and disagree with it.'],
        ['Human in the loop', 'Onboarding decisions affect real businesses. The AI supports the officer; it doesn\'t replace them.']
      ],
      stack: ['LLM', 'Risk scoring', 'Human-in-the-loop'],
      images: ['images/projects/sentinel-1.jpg'],
      github: '',
      live: '',
      team: 'Team project, built in a buildathon by Ant International.'
    },
    {
      id: 'pawmate',
      title: 'PawMate',
      kind: 'Team project · In progress',
      year: '2026',
      oneLiner: 'Pet adoption matches that explain themselves.',
      problem: 'Picking a pet from photos alone can lead to a poor match for both the adopter and the pet.',
      what: 'A pet adoption platform where adopters answer a compatibility questionnaire and get a ranked list of pets, each with an explanation of why it fits.',
      did: [
        'Working on the AI matching backend: questionnaire-based matching and ranked recommendations.',
        'Coordinating the team: splitting tasks and keeping work moving.'
      ],
      decisions: [
        ['Explain every match', 'A bare "93% match" means nothing. If the app says a dog suits you because you have a yard and work from home, you can trust it, or spot when it\'s wrong.']
      ],
      stack: ['JavaScript', 'HTML', 'CSS', 'bcrypt'],
      images: ['images/projects/pawmate-1.png', 'images/projects/pawmate-2.png', 'images/projects/pawmate-3.png'],
      github: '',
      live: '',
      team: 'Team project. I own the matching backend.'
    },
    {
      id: 'healthcare',
      title: 'Secure Community Healthcare PWA',
      kind: 'Team project',
      year: '2026',
      oneLiner: 'Screening records that save even when there\'s no signal.',
      problem: 'Community health screenings often happen where the internet is unreliable. If an app needs a connection to save, records get lost.',
      what: 'An offline-first progressive web app for community healthcare workflows: screenings, referrals and results. Data is saved on the device first and synced to the server when the connection comes back.',
      did: [
        'Built the screener workflow and the visual-acuity queue.',
        'Designed the normalised database schema.',
        'Found and fixed 3 OWASP vulnerabilities: SQL injection, XSS and broken access control.',
        'Worked in an Agile team through GitHub branches, pull requests and code reviews.'
      ],
      decisions: [
        ['Save locally first, sync later', 'Records go into IndexedDB on the device, so a dropped connection never loses a screening. Syncing happens when the network is back.'],
        ['Idempotent sync', 'If a sync request is retried after a bad connection, it shouldn\'t create the same record twice.'],
        ['Access control on the server', 'Hiding a button in the UI isn\'t security. Broken access control was one of the bugs we fixed, so permissions are checked on the backend for every request.']
      ],
      stack: ['React (PWA)', 'Express', 'Prisma', 'PostgreSQL', 'IndexedDB'],
      images: ['images/projects/healthcare-1.png', 'images/projects/healthcare-2.png', 'images/projects/healthcare-3.png', 'images/projects/healthcare-4.png', 'images/projects/healthcare-5.png'],
      github: '',
      live: '',
      team: 'Team project. My parts are listed above.'
    },
    {
      id: 'flexiwise',
      title: 'FlexiWise',
      kind: 'Capstone · UWS Fintech Programme',
      year: '2026',
      oneLiner: 'Safe weekly spending for gig workers whose income changes every week.',
      problem: 'Gig workers don\'t get the same pay every month, so a normal monthly budget doesn\'t work for them. A good week can easily hide a bad one coming.',
      what: 'A budgeting web app that works out how much a gig worker can safely spend this week, based on their irregular income.',
      did: [
        'Built the app with a React and TypeScript frontend and an Express, Prisma and PostgreSQL backend.',
        'Hardened authentication: Argon2id password hashing, sessions in HTTP-only cookies, CSRF protection and rate limiting.',
        'Wrote 400+ automated tests around the app and its calculations.'
      ],
      decisions: [
        ['Sessions in HTTP-only cookies, not localStorage', 'JavaScript on the page can\'t read an HTTP-only cookie, so even if an XSS bug slipped in, it couldn\'t steal a session. The trade-off: browsers send cookies automatically, which opens up CSRF. That\'s why CSRF protection is there too.'],
        ['Argon2id for passwords', 'It\'s deliberately slow and memory-hard, so if password hashes ever leaked, cracking them offline would be expensive.'],
        ['Rate limiting on login', 'Slows down password guessing and credential-stuffing attempts.'],
        ['Tests before features feel "done"', 'The app tells people how much money they can spend. A wrong number is worse than no number, so the calculations are covered by tests.']
      ],
      stack: ['React', 'TypeScript', 'Express', 'Prisma', 'PostgreSQL', 'Argon2id'],
      images: ['images/projects/flexiwise-1.png', 'images/projects/flexiwise-2.png', 'images/projects/flexiwise-3.png'],
      github: '',
      live: '',
      video: 'https://youtu.be/OuykCjQlad8'
    },
    {
      id: 'vision',
      title: 'Vision Screening Station',
      kind: 'J2EE coursework · Pair project',
      year: '2026',
      oneLiner: 'A Java web app for running vision screening events.',
      problem: 'Vision screening events involve lots of participants, and staff need one place to set up events and keep track of who is taking part.',
      what: 'A Java web application with authentication, session management, event management and participant workflows.',
      did: [
        'Login and logout, with passwords stored as SHA-256 hashes (I moved the hashing into a shared PasswordUtil class so registration and login hash the same way).',
        'Session handling, including a 30-minute timeout and an "expired" message.',
        'Page guards: one to check you’re logged in, and one to check you’re staff before opening staff pages.',
        'All the event pages: create, list (with a status filter), edit, details (with spots left), and deactivate with a confirmation step.',
        'Participant search, using a MySQL stored procedure.',
        'Set up the team’s cloud MySQL database on Aiven.'
      ],
      decisions: [],
      stack: ['Java', 'JSP', 'Servlets', 'JDBC', 'MySQL'],
      images: ['images/projects/vision-1.png', 'images/projects/vision-2.png', 'images/projects/vision-3.png', 'images/projects/vision-4.png'],
      github: '',
      live: '',
      video: 'https://youtu.be/H_7TQu1WflA',
      team: 'Built with one partner.'
    }
  ],

  /* ---------- More projects (compact list) ---------- */
  more: [
    { title: 'Internship Enquiry System', year: '2026', stack: 'Java · Swing · JDBC',
      text: 'A desktop app to create, view, update and delete internship enquiries and student records. Connected to a relational database through JDBC and structured with OOP (encapsulation, inheritance).', link: '' },
    { title: 'Sip Drop', year: '2026', stack: 'Express · PostgreSQL · JWT · bcrypt',
      text: 'A bubble tea ordering and management platform with secure login, product management, order processing and separate permissions for customers, employees and admins.', link: '' },
    { title: 'AI WhatsApp Assistant', year: '2026', stack: 'Groq API',
      text: 'An assistant that replies inside WhatsApp, powered by an LLM through the Groq API.', link: '' },
    { title: 'Collab AI', year: '2025', stack: 'Figma',
      text: 'A mobile app concept for teams working with AI. User research, wireframes and an interactive prototype.', link: '' },
    { title: 'Zero Waste Lifestyle Platform', year: '2025', stack: 'HTML · CSS · JavaScript',
      text: 'A responsive website that encourages small sustainable habits.', link: '' }
  ],

  /* ---------- Certificates ---------- */
  certs: [
    { img: 'images/certs/antspark-buildathon.jpg', title: 'ANTSPARK Buildathon 2026: AI for Good', note: '1st Runner Up · Ant International · 2026' },
    { img: 'images/certs/stempowered.jpg', title: 'STEMpowered Excellence Award', note: 'United Women Singapore · graduating from all 3 STEM programmes · 2026' },
    { img: 'images/certs/ai-ready-asean.jpg', title: 'AI Ready ASEAN Youth Challenge', note: 'Certificate of Merit · AI Singapore & ASEAN Foundation · 2026' },
    { img: 'images/certs/antspark-mentoring.jpg', title: 'ANTSPARK Girls and Women in Tech Mentoring Programme', note: 'Certificate of Participation · 2026' },
    { img: 'images/certs/uws-fintech.jpg', title: 'UWS Girls2Pioneers STEM First Fintech Programme', note: 'Certificate of Completion · 2026' },
    { img: 'images/certs/uws-explorer.jpg', title: 'UWS Girls2Pioneers STEM Explorer Programme', note: 'Certificate of Completion · 2026' }
  ]
};
