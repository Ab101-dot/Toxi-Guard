// Seed times are relative to "now" so the demo always has data in the default last-7-days report range.
// They are local wall-clock strings ("YYYY-MM-DD HH:mm"), the same format the pages display.
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const NOW = Date.now()
const pad = (n) => String(n).padStart(2, '0')
const stamp = (time) => {
  const d = new Date(time)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const ago = ({ days = 0, hours = 0, minutes = 0 }) => NOW - days * DAY - hours * HOUR - minutes * MINUTE
const relativeLabel = (time) => {
  const minutes = Math.max(1, Math.round((NOW - time) / MINUTE))
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.round(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

const T = {
  c1001: ago({ days: 5, hours: 4 }),
  c1002: ago({ days: 3, hours: 7 }),
  c1003: ago({ days: 2, hours: 5 }),
  c1004: ago({ days: 1, hours: 6 }),
  c1005: ago({ hours: 3, minutes: 20 }),
  c1006: ago({ minutes: 14 }),
  a503: ago({ days: 5, hours: 6 }),
  r701: ago({ days: 2, hours: 2 }),
}

export const initialComments = [
  {
    id: 'CMT-1006',
    predictionId: 'PRD-1006',
    userId: 'USR-08',
    content: 'Gali dena band karo warna report ho jaoge.',
    language: 'Roman Urdu',
    model: 'RoBERTa',
    label: 'Toxic',
    toxicityScore: 0.75,
    severity: 'Medium',
    status: 'Pending Review',
    createdAt: stamp(T.c1006),
  },
  {
    id: 'CMT-1005',
    predictionId: 'PRD-1005',
    userId: 'USR-07',
    content: 'The moderator response was helpful and clear.',
    language: 'English',
    model: 'BERT',
    label: 'Non-Toxic',
    toxicityScore: 0.06,
    severity: 'Low',
    status: 'Dismissed',
    createdAt: stamp(T.c1005),
  },
  {
    id: 'CMT-1004',
    predictionId: 'PRD-1004',
    userId: 'USR-06',
    content: 'Kill the service and burn the data center down.',
    language: 'English',
    model: 'RoBERTa',
    label: 'Toxic',
    toxicityScore: 0.98,
    severity: 'High',
    status: 'Pending Review',
    createdAt: stamp(T.c1004),
  },
  {
    id: 'CMT-1003',
    predictionId: 'PRD-1003',
    userId: 'USR-05',
    content: 'Tum jahil ho aur ye bohat bakwas baat hai.',
    language: 'Roman Urdu',
    model: 'LSTM',
    label: 'Toxic',
    toxicityScore: 0.83,
    severity: 'Medium',
    status: 'Pending Review',
    createdAt: stamp(T.c1003),
  },
  {
    id: 'CMT-1002',
    predictionId: 'PRD-1002',
    userId: 'USR-04',
    content: 'Please review the updated access policy by today.',
    language: 'English',
    model: 'BERT',
    label: 'Non-Toxic',
    toxicityScore: 0.18,
    severity: 'Low',
    status: 'Reviewed',
    createdAt: stamp(T.c1002),
  },
  {
    id: 'CMT-1001',
    predictionId: 'PRD-1001',
    userId: 'USR-03',
    content: 'I hate this community, you are all stupid.',
    language: 'English',
    model: 'RoBERTa',
    label: 'Toxic',
    toxicityScore: 0.94,
    severity: 'High',
    status: 'Pending Review',
    createdAt: stamp(T.c1001),
  },
  {
    id: 'CMT-0988',
    predictionId: 'PRD-0988',
    userId: 'USR-05',
    content: 'Your last post was abusive and I will report it to the admins.',
    language: 'English',
    model: 'BERT',
    label: 'Toxic',
    toxicityScore: 0.75,
    severity: 'Medium',
    status: 'Reviewed',
    createdAt: stamp(T.a503),
  },
]

export const initialAlerts = [
  {
    id: 'ALT-502',
    predictionId: 'PRD-1004',
    commentId: 'CMT-1004',
    severity: 'High',
    message: 'Escalation-worthy violent language flagged for moderator review.',
    status: 'Pending',
    createdAt: stamp(T.c1004 + MINUTE),
  },
  {
    id: 'ALT-501',
    predictionId: 'PRD-1001',
    commentId: 'CMT-1001',
    severity: 'High',
    message: 'High-risk toxic comment detected in public discussion thread.',
    status: 'Pending',
    createdAt: stamp(T.c1001 + MINUTE),
  },
  {
    id: 'ALT-503',
    predictionId: 'PRD-0988',
    commentId: 'CMT-0988',
    severity: 'Medium',
    message: 'Previously generated alert has been investigated and resolved.',
    status: 'Resolved',
    createdAt: stamp(T.a503),
  },
]

// The first three accounts are the demo logins (see DEMO_USERS in services/mockApi.js): same ids, names and emails.
export const initialUsers = [
  {
    id: 'USR-01',
    name: 'Arslan Ahmed',
    email: 'admin@toxiguard.demo',
    role: 'Admin',
    status: 'Active',
    createdAt: '2026-05-21',
  },
  {
    id: 'USR-02',
    name: 'Bilal Hassan',
    email: 'moderator@toxiguard.demo',
    role: 'Moderator',
    status: 'Active',
    createdAt: '2026-05-24',
  },
  {
    id: 'USR-03',
    name: 'Umar Riaz',
    email: 'user@toxiguard.demo',
    role: 'User',
    status: 'Active',
    createdAt: '2026-05-27',
  },
  {
    id: 'USR-04',
    name: 'Areeba Khan',
    email: 'areeba.khan@toxiguard.demo',
    role: 'User',
    status: 'Suspended',
    createdAt: '2026-06-02',
  },
  {
    id: 'USR-05',
    name: 'Hamza Sheikh',
    email: 'hamza.sheikh@toxiguard.demo',
    role: 'User',
    status: 'Active',
    createdAt: '2026-06-09',
  },
  {
    id: 'USR-06',
    name: 'Sana Malik',
    email: 'sana.malik@toxiguard.demo',
    role: 'User',
    status: 'Active',
    createdAt: '2026-06-14',
  },
  {
    id: 'USR-07',
    name: 'Bilal Hussain',
    email: 'bilal.hussain@toxiguard.demo',
    role: 'User',
    status: 'Active',
    createdAt: '2026-06-21',
  },
  {
    id: 'USR-08',
    name: 'Hira Farooq',
    email: 'hira.farooq@toxiguard.demo',
    role: 'User',
    status: 'Active',
    createdAt: '2026-06-28',
  },
]

export const initialLogs = [
  {
    id: 'LOG-301',
    type: 'Comment submitted',
    actor: 'System',
    message: 'Comment CMT-1001 submitted for automated analysis.',
    timestamp: stamp(T.c1001),
  },
  {
    id: 'LOG-302',
    type: 'Prediction completed',
    actor: 'RoBERTa Engine',
    message: 'Prediction PRD-1001 completed with a toxicity score of 94%.',
    timestamp: stamp(T.c1001 + MINUTE),
  },
  {
    id: 'LOG-303',
    type: 'Alert generated',
    actor: 'ToxiGuard AI',
    message: 'Alert ALT-501 generated for high-severity toxic content.',
    timestamp: stamp(T.c1001 + MINUTE),
  },
  {
    id: 'LOG-304',
    type: 'Alert resolved',
    actor: 'Bilal Hassan',
    message: 'Alert ALT-503 marked as resolved after review.',
    timestamp: stamp(T.a503 + 12 * MINUTE),
  },
]

export const initialReports = [
  {
    id: 'RPT-701',
    type: 'Daily Moderation Snapshot',
    generatedBy: 'Arslan Ahmed',
    createdAt: stamp(T.r701),
    findings: [
      'High severity comments increased during the last 4 hours.',
      'Roman Urdu content accounts for 32% of toxic submissions.',
      'RoBERTa captured the highest confidence toxic detections today.',
    ],
  },
]

export const initialNotifications = [
  {
    id: 'NTF-1001',
    title: 'New toxic comment detected',
    description: 'CMT-1006 was classified as toxic and sent to the moderation queue.',
    timestamp: relativeLabel(T.c1006),
    status: 'Pending',
    read: false,
    type: 'comment',
    route: '/comments',
  },
  {
    id: 'NTF-1002',
    title: 'High severity alert generated',
    description: 'ALT-502 was created for escalation-worthy violent language.',
    timestamp: relativeLabel(T.c1004 + MINUTE),
    status: 'High',
    read: false,
    type: 'alert',
    route: '/alerts',
  },
  {
    id: 'NTF-1003',
    title: 'Report generated',
    description: 'Daily Moderation Snapshot was added to Reports.',
    timestamp: relativeLabel(T.r701),
    status: 'Info',
    read: true,
    type: 'report',
    route: '/reports',
  },
  {
    id: 'NTF-1004',
    title: 'Alert resolved',
    description: 'ALT-503 was marked as resolved by Bilal Hassan.',
    timestamp: relativeLabel(T.a503 + 12 * MINUTE),
    status: 'Resolved',
    read: true,
    type: 'resolved',
    route: '/alerts',
  },
]

export const defaultSettings = {
  highSeverityThreshold: 85,
  mediumSeverityThreshold: 60,
  inAppNotifications: true,
  modelPreference: 'svm-tfidf',
  languageSupport: ['English', 'Roman Urdu', 'Urdu'],
}
