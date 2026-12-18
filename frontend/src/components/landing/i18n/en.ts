import type { LandingDict } from './types';

const en: LandingDict = {
  meta: { htmlLang: 'en', short: 'EN', nativeName: 'English' },
  strip: {
    before: 'PactVault Dual-Safe Room — Get',
    strong: '2 contract rooms & 5 AI/@bot credits free',
    after: 'for Vietnamese freelancers & studios.',
    cta: 'Claim it free →',
  },
  nav: {
    features: 'Features',
    demo: '15s demo',
    useCases: 'Industries',
    pricing: 'Pricing',
    enterRoom: 'Join with PIN',
    login: 'Log in',
    signup: 'Start free',
    workspace: 'My workspace',
    language: 'Language',
  },
  theme: { toggle: 'Display mode', light: 'Light mode', dark: 'Dark mode' },
  hero: {
    eyebrow: 'DUAL-SAFE DEAL ROOM · DIGITAL CONTRACTS · AUTOMATED VIETQR',
    title: 'Digital contracts, scope control & instant VietQR unlock.',
    subtitleBefore:
      'From a hurried “deal” chat message to an elegant SHA-256 sealed contract — the',
    subtitleAfter:
      'assistant stops scope creep, and the file vault unlocks the originals the moment your client scans VietQR.',
    cta: 'Start free now',
    roomPlaceholder: '6-digit room code...',
    roomButton: 'Client entry',
    note: '2 real rooms free · 0% project commission · Clients need no account',
    demoHint: 'Try the live 5-stage project demo',
    windowLabel: 'LIVE DEMO',
    windowHint: 'Click the buttons below to try the real flow',
    imageAlt: 'PactVault: digital contract, file proofing and VietQR payment on laptop and phone',
  },
  stageTabs: {
    pipeline: 'Project pipeline',
    brief: 'AI brief capture',
    contract: 'Contract & @bot',
    proofing: '1:1 proofing & ZIP',
    payment: 'VietQR payment',
  },
  chips: [
    { title: 'Contract v2.0 signed', sub: 'SHA-256 sealed · 89139A37…' },
    { title: '+3,650,000 ₫ received', sub: 'VietQR · Originals auto-unlocked' },
    { title: '@bot logged extra work', sub: '2 Standees 80×180cm → Addendum' },
  ],
  demoVideo: {
    watchCta: 'Watch live demo film',
    liveBadge: 'LIVE SCREEN RECORDING · REAL DATA',
    voiceLabel: 'Voiceover:',
    viVoice: 'Tiếng Việt',
    enVoice: 'English',
    listenWithSound: 'Play with voiceover',
    mute: 'Mute',
    unmute: 'Unmute',
    fullscreen: 'Fullscreen',
    chapters: [
      '01 · Workspace',
      '02 · 5s Contract Sign',
      '03 · @bot Addendum v2.0',
      '04 · 1:1 Proof Studio',
      '05 · iOS & QR Unlock',
    ],
  },
  showcase: {
    eyebrow: 'ONE LINK · ANY DEVICE',
    title: 'Your entire project workflow in one link.',
    freelancer: 'Freelancer view',
    client: 'Client view',
    deviceNote: 'Works right in desktop and mobile browsers — nothing to install, anytime, anywhere.',
    pause: 'Pause',
    play: 'Play',
  },
  split: [
    {
      id: 'payments',
      pill: 'QR payments',
      eyebrow: 'GET PAID · AUTOMATIC PAYMENT & UNLOCK',
      headline: 'Collect via VietQR and unlock originals in 3 seconds.',
      description:
        'No more awkward payment reminders. Your client approves the work, scans VietQR straight into your bank account and receives the unwatermarked originals 3 seconds later.',
      bullets: [
        '0% project commission — money lands directly in your personal / studio account',
        'Base package and every approved addendum roll into a single QR code',
        'Supports bank-generated VietQR and your own QR image, stripped of EXIF/GPS',
      ],
    },
    {
      id: 'contracts',
      pill: 'Digital contracts',
      eyebrow: 'SMART CONTRACTS · SHA-256 SEAL',
      headline: 'Review key terms and sign in 5 seconds — no account.',
      description:
        'Key variables (total fee, deposit, deadline, free revisions) are highlighted right inside the legal text, backed by a SHA-256 hash that exposes any silent edits.',
      bullets: [
        'Clients enter with a 4-digit PIN — no app download, no sign-up',
        'Contract auto-upgrades from v1.0 → v2.0 when extra work is approved',
        'Export a SHA-256 signed evidence dossier at any time',
      ],
    },
    {
      id: 'bot',
      pill: '@bot addendum',
      eyebrow: 'ANTI-SCOPE CREEP · VIETNAMESE @BOT ASSISTANT',
      headline: 'Turn extra client requests into clean paid addendums.',
      description:
        '@bot understands unaccented and abbreviated Vietnamese (“1tr8”, “2 củ rưỡi”). When a client asks @bot for extra work, it becomes a courteous addendum quote card automatically.',
      bullets: [
        'Greets returning clients with a short progress briefing',
        'Tells normal progress questions apart from genuine new-scope requests',
        'Defects against the original scope never consume the client’s free revisions',
      ],
    },
    {
      id: 'proofing',
      pill: '1:1 proofing',
      eyebrow: 'DUAL-SAFE VAULT · VERIFY BEFORE YOU PAY',
      headline: 'Protect master files while proving 1:1 sharpness.',
      description:
        'Freelancers never send originals first and get ghosted; clients never pay only to find blurry images or an empty 0KB .ZIP.',
      bullets: [
        'Diagonal watermark automatically protects every full preview',
        'Unblurred 1:1 pixel crops let clients verify true sharpness',
        'Scans the .ZIP central directory to flag fake 0KB files instantly',
      ],
    },
  ],
  liveDemo: {
    eyebrow: 'QUICK TWO-SIDED DEMO',
    title: 'See the two-sided workflow in 15 seconds.',
    clientTab: 'Client experience',
    freelancerTab: 'Freelancer experience',
    clientSteps: [
      { step: 'Step 01', title: 'Open the link & enter a 4-digit PIN', desc: 'No account, no app. @bot gives an instant progress summary every time the link is reopened.' },
      { step: 'Step 02', title: 'Read in 5s & sign', desc: 'Scan the highlighted numbers (fee, deadline, free revisions) and sign electronically with SHA-256.' },
      { step: 'Step 03', title: '1:1 proofing & studio feedback', desc: 'Toggle 1:1 sharpness or inspect the .ZIP contents. Reporting a scope defect costs no revision.' },
      { step: 'Step 04', title: 'Scan VietQR, get the originals', desc: 'Approve the delivery to reveal the VietQR code and download every unwatermarked original.' },
    ],
    freelancerSteps: [
      { step: 'Step 01', title: 'Paste a chat → contract', desc: 'AI extracts Vietnamese prices, deposit, deadline and deliverables in about 2 seconds.' },
      { step: 'Step 02', title: '@bot collects extra work', desc: 'Client @bot requests turn into quote-pending tasks instead of free unpaid revisions.' },
      { step: 'Step 03', title: 'Upload to the watermark vault', desc: 'Auto watermarking, 1:1 proof extraction and originals locked safely in the vault.' },
      { step: 'Step 04', title: 'Payment lands, files unlock', desc: 'Automatic reconciliation via SePay webhook or one-tap confirmation on the multi-project dashboard.' },
    ],
    ctaText: 'Already have a 6-digit room code from a freelancer / studio, or want to create a demo room now?',
    ctaRoom: 'Enter client room code',
    ctaSignup: 'Open the free freelancer dashboard',
  },
  useCases: {
    eyebrow: 'BUILT FOR CREATIVE PROFESSIONALS',
    title: 'Tailored protection for every creative discipline.',
    roles: [
      { role: 'Graphic & UI/UX Designer', pain: 'Lock AI/PSD/Figma originals behind watermarks + 1:1 proofs and keep revision counts under control.', stat: 'Save ~4.5 hours of quoting & chasing invoices per week' },
      { role: 'Video Editor & Motion VFX', pain: 'Auto-create addendums when clients ask for extra 9:16 / 16:9 exports or last-minute script changes.', stat: 'Recover +28% revenue from small extra tasks' },
      { role: 'Web / App Freelance Dev', pain: 'Transparent .ZIP source inspection with clearly scoped features and warranty.', stat: '100% payment reconciliation via PV reference codes' },
      { role: 'Photographer & Creative Studio', pain: 'Online proofing grid where clients heart their picks, with PIN-limited device access.', stat: 'A premium, studio-grade experience on mobile' },
    ],
  },
  pricing: {
    eyebrow: 'TRANSPARENT PRICING · 0% PROJECT COMMISSION',
    title: 'Keep 100% of what you earn.',
    desc: 'Unlike marketplaces that hold your money and take 15–20%, PactVault sends 100% of VietQR payments straight to your bank account.',
    tiers: [
      { name: 'Starter', badge: 'Free forever', price: '0 ₫', period: '', desc: 'For freelancers who want to try it on a real project.', featured: false, cta: 'Create a free room', perks: ['2 free deal rooms per account', '5 AI brief / @bot credits', 'Up to 5 devices per room', 'Watermark, 1:1 proofing & .ZIP inspection'] },
      { name: 'PactVault Pro', badge: 'Most popular', price: '69.000 ₫', period: ' / 30 days', desc: 'Unlimited rooms and @bot for busy professional freelancers.', featured: true, cta: 'Start with Pro', perks: ['Unlimited deal rooms & contracts', 'Unlimited AI extraction & @bot', 'Up to 20 client members per room', '24/7 SePay webhook auto-unlock'] },
      { name: 'PactVault Studio', badge: 'Agencies & teams', price: '199.000 ₫', period: ' / 30 days', desc: 'For production houses & creative agencies that need tighter security and their own brand.', featured: false, cta: 'Open a Studio account', perks: ['Everything in Pro, unlimited', 'Up to 50 members per project room', 'Device management & instant PIN revocation', 'Your studio brand on contracts & previews'] },
    ],
  },
  closing: {
    badge: 'Your first contract room takes just 30 seconds',
    title: 'Launch your first protected project room today.',
    primary: 'Create a free account',
    secondary: 'Log in to the dashboard',
  },
  footer: {
    tagline: '— Transparent agreements, automated delivery for creative professionals.',
    enterRoom: 'Join with room code',
    login: 'Log in',
    register: 'Sign up',
  },
};

export default en;
