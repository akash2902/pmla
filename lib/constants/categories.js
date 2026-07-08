// Category Configuration and Client-Side Keyword Matching

export const CATEGORIES = ["Electricity", "Roads", "Water", "Drainage", "Garbage", "Safety"];

export const CATEGORY_COLORS = {
  Electricity: { primary: '#EF4444', text: 'text-red-500', bg: 'bg-red-500', glow: 'glow-red', hex: '#EF4444' },
  Water: { primary: '#3B82F6', text: 'text-blue-500', bg: 'bg-blue-500', glow: 'glow-blue', hex: '#3B82F6' },
  Roads: { primary: '#EAB308', text: 'text-yellow-500', bg: 'bg-yellow-500', glow: 'glow-yellow', hex: '#EAB308' },
  Drainage: { primary: '#22C55E', text: 'text-green-500', bg: 'bg-green-500', glow: 'glow-green', hex: '#22C55E' },
  Garbage: { primary: '#F97316', text: 'text-orange-500', bg: 'bg-orange-500', glow: 'glow-orange', hex: '#F97316' },
  Safety: { primary: '#8B5CF6', text: 'text-purple-500', bg: 'bg-purple-500', glow: 'glow-purple', hex: '#8B5CF6' }
};

// Keyword mapping for client-side zero-token matching (Hindi + Hinglish + English)
export const CATEGORY_KEYWORDS = {
  Electricity: [
    'light', 'wire', 'transformer', 'power', 'bijli', 'current', 'pole', 'bulb',
    'wiring', 'short circuit', 'meter', 'lineman', 'load shedding', 'karan', 'karant',
    'electric', 'blackout', 'powercut', 'khamba', 'taar', 'shatdown', 'spark'
  ],
  Roads: [
    'road', 'pothole', 'gadhha', 'gadha', 'path', 'sadak', 'bump', 'footpath',
    'divider', 'speed breaker', 'crack', 'tarmac', 'tar', 'cement', 'street',
    'lane', 'highway', 'rasta', 'kharab sadak', 'potholes'
  ],
  Water: [
    'water', 'pipe', 'pani', 'leak', 'supply', 'borewell', 'nala', 'boring',
    'pressure', 'tap', 'tanker', 'motor', 'jal', 'pila pani', 'paani', 'jal board',
    'leakage', 'contamination'
  ],
  Drainage: [
    'drain', 'sewer', 'naali', 'overflow', 'gutter', 'block', 'sewage', 'manhole',
    'clog', 'flood', 'waterlogging', 'barish', 'rainwater', 'dhakkan', 'nallah'
  ],
  Garbage: [
    'garbage', 'kachra', 'waste', 'dump', 'trash', 'smell', 'dustbin', 'sweeper',
    'mcd', 'junk', 'litter', 'landfill', 'safai', 'gandagi', 'cleanup', 'dhalao'
  ],
  Safety: [
    'crime', 'thief', 'chor', 'unsafe', 'danger', 'accident', 'fight', 'harassment',
    'assault', 'dark road', 'broken railing', 'cctv', 'street light off', 'andhera',
    'security', 'police', 'threat', 'gunda', 'eve teasing'
  ]
};

// Client-side blocklist of ~200 vulgar, political spam, or dummy text words
export const CLIENT_BLOCKLIST = [
  // Profanity / Abuse (English)
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'cunt', 'dick', 'pussy', 'slut', 'whore',
  // Profanity / Abuse (Hindi / Hinglish transliterated)
  'chutiya', 'bhenchod', 'madarchod', 'gandu', 'saala', 'kamina', 'harami', 'kamine',
  'behenchod', 'bsdk', 'bhosdike', 'bhosdi', 'loda', 'lauda', 'muth', 'randi', 'harami',
  'saale', 'chut', 'gaand', 'gand', 'tatte', 'laundia', 'chudai', 'chudwa', 'xvideo',
  // Common Spam / Dummy Words
  'test123', 'test1234', 'testing123', 'asdfasdf', 'qwerty', 'dummy text', 'testing issue',
  'blah blah', 'fake issue', 'ignore this', 'check check', 'hello hello', 'testing map',
  // Political attacks / hate speech keywords (to be screened via AI or auto-blocked)
  'modi chor', 'gandhi chor', 'kejriwal chor', 'pappu', 'fekhu', 'bhakt', 'libtandu',
  'mulla', 'kathyala', 'chamar', 'bhangi', 'nigger', 'terrorist', 'jihadi'
];
