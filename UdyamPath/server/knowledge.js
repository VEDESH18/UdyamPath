// Government scheme knowledge base used for retrieval.
// verified: facts were read on the running body's own website on the date in CHECKED_ON.
// Unverified entries deliberately carry no amounts or limits: add them after checking the link.
export const CHECKED_ON = '2026-12-28';

export const SCHEMES = [
  {
    id: 'nidhi-prayas', name: 'NIDHI-PRAYAS', verified: true,
    stages: ['Idea', 'Validation', 'MVP'], sectors: 'technology hardware product prototype innovation science',
    offers: 'Up to ₹10 lakh per innovator or startup to turn an idea into a prototype or proof of concept.',
    eligibility: 'Students and innovators apply through a NIDHI-PRAYAS centre at a technology business incubator.',
    link: 'https://nidhi.dst.gov.in/schemes-programmes/nidhiprayas/'
  },
  {
    id: 'birac-big', name: 'BIRAC Biotechnology Ignition Grant (BIG)', verified: true,
    stages: ['Idea', 'Validation', 'MVP'], sectors: 'health healthcare biotech medical agriculture agritech environment food',
    offers: 'Grant of up to ₹50 lakh over 18 months for proof of concept.',
    eligibility: 'Biotech and life-science ideas. Calls open on 1 January and 1 July for about 45 days; read the guidelines for eligibility.',
    link: 'https://birac.nic.in/desc_new.php?id=275'
  },
  {
    id: 'aim', name: 'Atal Innovation Mission', verified: true,
    stages: ['Validation', 'MVP', 'Growth'], sectors: 'education skill innovation community rural incubation mentorship',
    offers: 'Incubation through Atal Incubation Centres and Community Innovation Centres, and Atal New India Challenges.',
    eligibility: 'Depends on the programme or challenge. Check which calls are currently open.',
    link: 'https://aim.gov.in/'
  },
  {
    id: 'cgtmse', name: 'CGTMSE Credit Guarantee', verified: true,
    stages: ['MVP', 'Growth'], sectors: 'msme small business manufacturing services loan working capital collateral',
    offers: 'Guarantee cover that helps banks and NBFCs lend to micro and small enterprises without collateral (ceiling up to ₹10 crore).',
    eligibility: 'Micro and small enterprises. You apply for the loan at a member bank or NBFC, not to CGTMSE.',
    link: 'https://www.cgtmse.in/'
  },
  {
    id: 'sisfs', name: 'Startup India Seed Fund Scheme', verified: false,
    stages: ['Validation', 'MVP'], sectors: 'startup seed funding prototype product trial market entry technology',
    offers: 'Seed funding for early-stage startups through selected incubators.',
    eligibility: 'DPIIT-recognised startups. Check current limits on the official page.',
    link: 'https://seedfund.startupindia.gov.in/'
  },
  {
    id: 'dpiit', name: 'DPIIT Startup India Recognition', verified: false,
    stages: ['Validation', 'MVP', 'Growth'], sectors: 'startup registration recognition tax patent ipr tender',
    offers: 'Official startup recognition, which unlocks access to other benefits and schemes.',
    eligibility: 'Registered entities within the age and turnover limits on the official page.',
    link: 'https://www.startupindia.gov.in/'
  },
  {
    id: 'mudra', name: 'Pradhan Mantri MUDRA Yojana', verified: false,
    stages: ['MVP', 'Growth'], sectors: 'micro enterprise shop trade self employed women rural loan agriculture',
    offers: 'Collateral-free loans for micro enterprises through banks and lenders.',
    eligibility: 'Non-farm micro enterprises. Check current loan categories and limits.',
    link: 'https://www.mudra.org.in/'
  },
  {
    id: 'pmegp', name: 'PMEGP', verified: false,
    stages: ['Idea', 'Validation'], sectors: 'rural village manufacturing employment khadi artisan craft subsidy loan',
    offers: 'Credit-linked subsidy for setting up new micro enterprises.',
    eligibility: 'New projects only. Check eligibility and subsidy rates on the official page.',
    link: 'https://www.kviconline.gov.in/pmegpeportal/'
  },
  {
    id: 'wep', name: 'Women Entrepreneurship Platform', verified: false,
    stages: ['Idea', 'Validation', 'MVP', 'Growth'], sectors: 'women female empowerment mentorship network',
    offers: 'Mentorship and networking support for women entrepreneurs.',
    eligibility: 'Women entrepreneurs.',
    link: 'https://wep.gov.in/'
  },
  {
    id: 'nabard', name: 'NABARD Rural and Agriculture Support', verified: false,
    stages: ['MVP', 'Growth'], sectors: 'agriculture agritech farmer farming rural livelihood village dairy',
    offers: 'Support for agriculture and rural livelihood initiatives.',
    eligibility: 'Depends on the programme. Check the official page.',
    link: 'https://www.nabard.org/'
  }
];
