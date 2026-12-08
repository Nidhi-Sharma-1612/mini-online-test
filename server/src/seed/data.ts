import type { QuestionInput, Role } from '@mot/shared';

/**
 * Demo accounts. These are intentionally public (they're listed in the README
 * so reviewers can log in). Re-running the seed resets their passwords.
 */
export const DEMO_USERS: { name: string; email: string; password: string; role: Role }[] = [
  { name: 'Demo Student', email: 'student@demo.com', password: 'Student@123', role: 'student' },
  { name: 'Demo Admin', email: 'admin@demo.com', password: 'Admin@123', role: 'admin' },
];

export const SEED_QUESTIONS: QuestionInput[] = [
  {
    text: 'What does the "M" in the MERN stack stand for?',
    options: ['MySQL', 'MongoDB', 'Mongoose', 'Material UI'],
    correctIndex: 1,
  },
  {
    text: 'Which HTTP status code means a resource was successfully created?',
    options: ['200 OK', '204 No Content', '201 Created', '302 Found'],
    correctIndex: 2,
  },
  {
    text: 'Which React hook is used to run side effects such as fetching data?',
    options: ['useEffect', 'useMemo', 'useRef', 'useContext'],
    correctIndex: 0,
  },
  {
    text: 'In Express, what does calling next() inside a middleware do?',
    options: [
      'Ends the response',
      'Restarts the server',
      'Sends a 404 response',
      'Passes control to the next middleware',
    ],
    correctIndex: 3,
  },
  {
    text: 'Which MongoDB method returns at most one matching document?',
    options: ['find()', 'findOne()', 'aggregate()', 'distinct()'],
    correctIndex: 1,
  },
  {
    text: 'Why should passwords be stored using a hash like bcrypt instead of plain text?',
    options: [
      'It makes passwords shorter',
      'It makes logins faster',
      'A database leak does not directly reveal the passwords',
      'It is required by MongoDB',
    ],
    correctIndex: 2,
  },
  {
    text: 'What is the main benefit of marking a cookie as httpOnly?',
    options: [
      'JavaScript in the page cannot read it',
      'It is only sent over HTTP, not HTTPS',
      'It never expires',
      'It is shared across all websites',
    ],
    correctIndex: 0,
  },
  {
    text: 'Which array method creates a new array with the results of calling a function on every element?',
    options: ['forEach()', 'filter()', 'reduce()', 'map()'],
    correctIndex: 3,
  },
  {
    text: 'What does JSX compile to in React?',
    options: [
      'HTML files',
      'Function calls that create React elements',
      'CSS modules',
      'Web Components',
    ],
    correctIndex: 1,
  },
  {
    text: 'Which of these is NOT a valid JavaScript primitive type?',
    options: ['string', 'boolean', 'array', 'symbol'],
    correctIndex: 2,
  },
  {
    text: 'In a React list, why should each item have a unique "key" prop?',
    options: [
      'So React can track which items changed, were added or removed',
      'To style each item differently',
      'It is required for accessibility',
      'To make items clickable',
    ],
    correctIndex: 0,
  },
  {
    text: 'What does the "await" keyword do?',
    options: [
      'Creates a new thread',
      'Pauses an async function until a Promise settles',
      'Delays code by a fixed number of seconds',
      'Cancels a Promise',
    ],
    correctIndex: 1,
  },
  {
    text: 'Which HTTP method is conventionally used to update an existing resource completely?',
    options: ['GET', 'POST', 'DELETE', 'PUT'],
    correctIndex: 3,
  },
  {
    text: 'What is a MongoDB index mainly used for?',
    options: [
      'Encrypting documents',
      'Backing up the database',
      'Speeding up queries and enforcing uniqueness',
      'Validating JSON syntax',
    ],
    correctIndex: 2,
  },
  {
    text: 'What does the CSS rule "display: flex" do to an element?',
    options: [
      'Makes its direct children flexible items laid out in a row or column',
      'Hides the element',
      'Makes the element float to the left',
      'Turns the element into a table',
    ],
    correctIndex: 0,
  },
];
