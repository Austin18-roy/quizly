require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('./db');
const User = require('../models/User');
const Category = require('../models/Category');
const Question = require('../models/Question');

const SEED_CATEGORIES = [
  {
    name: 'Web Fundamentals',
    subtitle: 'Frontend Engineering',
    description: 'Semantic HTML, responsive CSS grids, accessibility standards, and core HTTP/browser APIs.',
    difficulty: 'Beginner',
    icon: 'code',
    timeLimitMinutes: 15,
    passPercentage: 70,
    active: true
  },
  {
    name: 'SQL & Data Modeling',
    subtitle: 'Database Systems',
    description: 'Relational schemas, normalization forms, query optimization, indexing, and ACID transactions.',
    difficulty: 'Intermediate',
    icon: 'database',
    timeLimitMinutes: 20,
    passPercentage: 70,
    active: true
  },
  {
    name: 'System Architecture',
    subtitle: 'Backend & Distributed',
    description: 'Caching strategies, consistent hashing, rate limiting, and distributed system trade-offs.',
    difficulty: 'Advanced',
    icon: 'psychology',
    timeLimitMinutes: 15,
    passPercentage: 70,
    active: true
  },
  {
    name: 'UI/UX Design Systems',
    subtitle: 'Product Design',
    description: 'Typography hierarchy, semantic design tokens, WCAG contrast ratios, and accessible interactions.',
    difficulty: 'All Levels',
    icon: 'palette',
    timeLimitMinutes: 12,
    passPercentage: 70,
    active: true
  },
  {
    name: 'JavaScript & Async',
    subtitle: 'Runtime & Patterns',
    description: 'Closures, event loop microtasks, Promise combinators, and DOM event delegation.',
    difficulty: 'Intermediate',
    icon: 'terminal',
    timeLimitMinutes: 15,
    passPercentage: 70,
    active: true
  },
  {
    name: 'Data Structures',
    subtitle: 'Computer Science',
    description: 'Trees, hash maps, graph traversals, heaps, and asymptotic Big-O complexity.',
    difficulty: 'Advanced',
    icon: 'account_tree',
    timeLimitMinutes: 20,
    passPercentage: 70,
    active: true
  }
];

const SEED_QUESTIONS_BY_CATEGORY = {
  'Web Fundamentals': [
    {
      questionText: 'Which HTML element is most appropriate for wrapping the primary navigation links of a web application?',
      options: ['<section>', '<nav>', '<aside>', '<header>'],
      correctAnswer: 1,
      explanation: 'The <nav> landmark element identifies a section of major navigation links for assistive technologies and document structure.'
    },
    {
      questionText: 'Which CSS Grid property ensures that all cards in a row stretch to match the height of the tallest card?',
      options: ['align-items: stretch', 'justify-content: space-between', 'grid-auto-flow: dense', 'place-self: center'],
      correctAnswer: 0,
      explanation: 'align-items: stretch stretches grid items across the block axis of their row so sibling cards align evenly.'
    },
    {
      questionText: 'What is the minimum WCAG AA contrast ratio required for standard body text against its background?',
      options: ['2.5 : 1', '3.0 : 1', '4.5 : 1', '7.0 : 1'],
      correctAnswer: 2,
      explanation: 'WCAG 2.1 Level AA requires at least a 4.5:1 contrast ratio for normal-sized text.'
    },
    {
      questionText: 'Which HTTP status code indicates that a request succeeded and a new resource was created?',
      options: ['200 OK', '201 Created', '204 No Content', '304 Not Modified'],
      correctAnswer: 1,
      explanation: 'HTTP 201 Created confirms the request succeeded and resulted in one or more new resources.'
    },
    {
      questionText: 'In JavaScript, which method prevents an event from bubbling up to parent DOM elements?',
      options: ['event.preventDefault()', 'event.stopPropagation()', 'event.cancelBubble()', 'event.returnValue()'],
      correctAnswer: 1,
      explanation: 'event.stopPropagation() stops the event from continuing through the capturing or bubbling phase.'
    },
    {
      questionText: 'Which HTTP method is idempotent and typically used to replace an existing resource completely?',
      options: ['POST', 'PUT', 'PATCH', 'CONNECT'],
      correctAnswer: 1,
      explanation: 'PUT replaces the target resource with the request payload and produces the same server state when repeated.'
    },
    {
      questionText: 'What does the `defer` attribute on a `<script>` tag do?',
      options: ['Blocks HTML parsing until executed', 'Downloads in parallel and executes after HTML parsing completes', 'Executes immediately before DOM parsing', 'Prevents the script from caching'],
      correctAnswer: 1,
      explanation: 'Scripts with `defer` download asynchronously without blocking parsing and execute in order right before DOMContentLoaded.'
    },
    {
      questionText: 'Which `<meta>` tag instructs mobile browsers to match the layout viewport width to the device width?',
      options: ['<meta name="viewport" content="width=device-width, initial-scale=1.0">', '<meta charset="UTF-8">', '<meta http-equiv="X-UA-Compatible">', '<meta name="robots" content="index">'],
      correctAnswer: 0,
      explanation: 'Setting width=device-width and initial-scale=1.0 enables responsive layouts on mobile viewports.'
    },
    {
      questionText: 'Which CSS unit scales relative to the root `<html>` element font size?',
      options: ['em', 'rem', 'vh', 'ch'],
      correctAnswer: 1,
      explanation: 'rem (root em) is always relative to the root html element font-size, avoiding nested compounding.'
    },
    {
      questionText: 'Which HTTP response status code indicates that a client must authenticate to gain network/resource access?',
      options: ['400 Bad Request', '401 Unauthorized', '404 Not Found', '409 Conflict'],
      correctAnswer: 1,
      explanation: '401 Unauthorized indicates missing or invalid authentication credentials.'
    }
  ],
  'SQL & Data Modeling': [
    {
      questionText: 'Which SQL JOIN returns all rows from the left table and matched rows from the right table, filling unmatched right columns with NULL?',
      options: ['INNER JOIN', 'LEFT OUTER JOIN', 'CROSS JOIN', 'NATURAL JOIN'],
      correctAnswer: 1,
      explanation: 'LEFT OUTER JOIN preserves every record from the left table even when no matching row exists on the right.'
    },
    {
      questionText: 'What is the primary goal of Third Normal Form (3NF) in relational schema design?',
      options: ['Eliminate all foreign keys', 'Remove transitive dependencies on non-key attributes', 'Store arrays inside single columns', 'Duplicate lookup values for read speed'],
      correctAnswer: 1,
      explanation: '3NF ensures non-key attributes depend only on the primary key, eliminating transitive dependencies.'
    },
    {
      questionText: 'Which data structure do most relational databases use by default for general-purpose indexes?',
      options: ['Linked list', 'Balanced B+ Tree', 'Adjacency matrix', 'Bloom filter'],
      correctAnswer: 1,
      explanation: 'B+ Trees keep keys sorted in balanced leaf pages for O(log n) lookups and fast range queries.'
    },
    {
      questionText: 'Which SQL clause filters groups created by GROUP BY based on aggregate conditions?',
      options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
      correctAnswer: 1,
      explanation: 'WHERE filters individual rows before grouping, whereas HAVING filters groups after aggregation.'
    },
    {
      questionText: 'In ACID transactions, what does "Isolation" guarantee?',
      options: ['Committed changes survive crashes', 'Concurrent transactions do not corrupt each other’s intermediate state', 'Data types match column constraints', 'Queries always execute in under 10ms'],
      correctAnswer: 1,
      explanation: 'Isolation ensures concurrent execution leaves the database in the same state as serial execution.'
    },
    {
      questionText: 'Which SQL constraint guarantees that every value in a column is distinct and not NULL when designated as the row identifier?',
      options: ['CHECK', 'PRIMARY KEY', 'DEFAULT', 'INDEX'],
      correctAnswer: 1,
      explanation: 'A PRIMARY KEY enforces both uniqueness and NOT NULL on the identifying column(s).'
    },
    {
      questionText: 'What happens during an `INNER JOIN` when a row in Table A has no matching row in Table B?',
      options: ['It is returned with NULLs for Table B', 'It is excluded from the result set', 'It triggers a foreign key error', 'It duplicates the previous row'],
      correctAnswer: 1,
      explanation: 'INNER JOIN returns only rows where the join predicate matches in both tables.'
    },
    {
      questionText: 'Which SQL command removes all rows from a table quickly without dropping the table structure itself?',
      options: ['DROP TABLE', 'TRUNCATE TABLE', 'ALTER TABLE', 'REVOKE'],
      correctAnswer: 1,
      explanation: 'TRUNCATE TABLE deallocates all rows from a table while keeping its schema, indexes, and constraints intact.'
    },
    {
      questionText: 'What is a composite key in a relational database?',
      options: ['An encrypted password column', 'A primary key formed by combining two or more columns', 'A key shared across two separate servers', 'An auto-incrementing integer column'],
      correctAnswer: 1,
      explanation: 'A composite key uses multiple columns together to uniquely identify each row, common in join tables.'
    },
    {
      questionText: 'Which SQL aggregate function counts non-NULL values in a column?',
      options: ['SUM()', 'COUNT()', 'AVG()', 'MAX()'],
      correctAnswer: 1,
      explanation: 'COUNT(column) counts the number of rows where that column is not NULL.'
    }
  ],
  'System Architecture': [
    {
      questionText: 'Which caching strategy loads data into the cache only when a cache miss occurs on read?',
      options: ['Write-through', 'Cache-aside (lazy loading)', 'Write-behind', 'Read-ahead prefetch'],
      correctAnswer: 1,
      explanation: 'Cache-aside checks the cache first; on a miss, the app queries the database and populates the cache.'
    },
    {
      questionText: 'Which rate-limiting algorithm allows short bursts up to a bucket capacity while refilling tokens at a steady rate?',
      options: ['Fixed window counter', 'Token bucket', 'Round robin', 'Consistent hashing'],
      correctAnswer: 1,
      explanation: 'Token bucket refills tokens at a fixed rate up to capacity, permitting controlled bursts.'
    },
    {
      questionText: 'According to the CAP theorem, during a network partition a distributed data store must choose between:',
      options: ['Latency and throughput', 'Consistency and Availability', 'Durability and Encryption', 'Sharding and Replication'],
      correctAnswer: 1,
      explanation: 'CAP states that under a network partition (P), a system must trade off linearizable Consistency (C) vs Availability (A).'
    },
    {
      questionText: 'Why is consistent hashing preferred over modulo hashing (`key % N`) for distributed cache nodes?',
      options: ['It compresses payload sizes', 'It minimizes key remapping when nodes are added or removed', 'It eliminates network latency', 'It enforces strict SQL schemas'],
      correctAnswer: 1,
      explanation: 'Consistent hashing remaps only roughly K/N keys when cluster membership changes.'
    },
    {
      questionText: 'What HTTP header pattern helps clients and servers handle safe retries of non-idempotent POST requests?',
      options: ['Cache-Control', 'Idempotency-Key', 'Accept-Encoding', 'X-Frame-Options'],
      correctAnswer: 1,
      explanation: 'An Idempotency-Key enables servers to deduplicate retried requests and return the original response.'
    },
    {
      questionText: 'What is the primary purpose of a Circuit Breaker pattern in microservices?',
      options: ['Encrypt TLS traffic', 'Prevent cascading failures when a downstream service is unhealthy', 'Compress JSON responses', 'Balance static files on disk'],
      correctAnswer: 1,
      explanation: 'A circuit breaker trips after repeated failures and fails fast, giving the struggling dependency time to recover.'
    },
    {
      questionText: 'Which load-balancing algorithm directs new requests to the server with the fewest active connections?',
      options: ['Random', 'Least Connections', 'Static IP', 'Broadcast'],
      correctAnswer: 1,
      explanation: 'Least Connections routes traffic toward servers handling fewer active requests, ideal for uneven request durations.'
    },
    {
      questionText: 'Why are message queues (like RabbitMQ or Kafka) used between web APIs and heavy background jobs?',
      options: ['To block HTTP responses longer', 'To decouple producers from consumers and absorb traffic spikes', 'To replace all relational databases', 'To disable authentication'],
      correctAnswer: 1,
      explanation: 'Queues buffer bursts and decouple asynchronous workers so API endpoints stay responsive.'
    },
    {
      questionText: 'What does horizontal scaling (scaling out) mean?',
      options: ['Upgrading a single server CPU and RAM', 'Adding more server instances behind a load balancer', 'Increasing monitor screen width', 'Minifying JavaScript bundles'],
      correctAnswer: 1,
      explanation: 'Horizontal scaling distributes workload across multiple independent machines rather than enlarging one node.'
    },
    {
      questionText: 'What is a "cache stampede" (thundering herd)?',
      options: ['Deleting a Redis server', 'Many concurrent requests missing an expired hot key and hitting the DB simultaneously', 'Compressing cached keys with gzip', 'Using TTLs longer than 24 hours'],
      correctAnswer: 1,
      explanation: 'When a popular key expires, simultaneous misses can overwhelm the origin database unless mitigated with locking or jitter.'
    }
  ],
  'UI/UX Design Systems': [
    {
      questionText: 'What is the primary benefit of semantic design tokens (e.g., `surface-secondary`, `on-surface`) over raw hex codes?',
      options: ['Smaller HTML file size', 'Consistent theming and clear intent across components', 'Faster DNS resolution', 'Automatic database indexing'],
      correctAnswer: 1,
      explanation: 'Semantic tokens express UI role and contrast intent rather than hardcoded colors.'
    },
    {
      questionText: 'Which CSS property ensures numbers inside timers, tables, and counters align vertically without horizontal jitter?',
      options: ['font-variant-numeric: tabular-nums', 'text-transform: uppercase', 'letter-spacing: 0.2em', 'word-break: break-all'],
      correctAnswer: 0,
      explanation: 'tabular-nums gives every digit equal advance width so changing timers do not shift layout.'
    },
    {
      questionText: 'What is the recommended minimum touch target size in WCAG 2.2 AA / mobile design guidelines?',
      options: ['16 x 16 px', '24 x 24 px (44 x 44 px optimal)', '10 x 10 px', '72 x 72 px'],
      correctAnswer: 1,
      explanation: 'WCAG 2.2 AA sets a 24x24 CSS px floor while 44x44 px ensures comfortable touch usability.'
    },
    {
      questionText: 'Which ARIA attribute informs screen readers whether a toggle button’s controlled menu is open or closed?',
      options: ['aria-hidden', 'aria-expanded', 'aria-placeholder', 'aria-sort'],
      correctAnswer: 1,
      explanation: 'aria-expanded="true" or "false" announces collapsible state changes to assistive technology.'
    },
    {
      questionText: 'Why should modal dialogs use `role="dialog"` and `aria-modal="true"` (or native `<dialog>`)?',
      options: ['To improve SEO rankings', 'To inform assistive technology that background content is inert', 'To disable CSS animations', 'To bypass CORS restrictions'],
      correctAnswer: 1,
      explanation: 'Explicit dialog semantics help screen readers keep focus and reading order inside the active modal.'
    },
    {
      questionText: 'Why should `:focus-visible` be preferred over removing outlines globally (`outline: none`)?',
      options: ['It hides buttons on desktop', 'It preserves clear focus indicators for keyboard users without cluttering mouse clicks', 'It increases page load speed', 'It disables tab navigation'],
      correctAnswer: 1,
      explanation: ':focus-visible displays focus rings during keyboard navigation while avoiding unwanted rings on pointer clicks.'
    },
    {
      questionText: 'Which layout pattern works best when presenting empty states in data-driven views?',
      options: ['A blank white screen', 'An informative icon, short explanation, and clear next action', 'A 500 server error alert', 'Disabling the navigation bar'],
      correctAnswer: 1,
      explanation: 'Helpful empty states explain why nothing appears yet and guide users toward creating or filtering items.'
    },
    {
      questionText: 'What makes a status badge accessible to users with color vision deficiency?',
      options: ['Relying solely on red vs green background color', 'Pairing color with clear text labels and distinct icons', 'Using 8px font size', 'Hiding the badge on hover'],
      correctAnswer: 1,
      explanation: 'Combining text and icons alongside color guarantees status meaning is never conveyed by color alone.'
    },
    {
      questionText: 'Why should form validation errors use `role="alert"` or `aria-live="polite"` alongside `aria-describedby`?',
      options: ['To style borders purple', 'So screen readers announce errors and associate them with the invalid input', 'To bypass HTML5 forms', 'To encrypt form submissions'],
      correctAnswer: 1,
      explanation: 'Live regions and aria-describedby ensure assistive tech users immediately hear which field needs correction.'
    },
    {
      questionText: 'What is the purpose of a consistent spacing scale (e.g., 4px, 8px, 16px, 24px, 32px)?',
      options: ['Randomizes card padding', 'Creates predictable visual rhythm and alignment across screens', 'Forces fixed pixel widths everywhere', 'Removes responsive breakpoints'],
      correctAnswer: 1,
      explanation: 'A constrained spacing scale keeps cards, grids, and forms visually cohesive across every page.'
    }
  ],
  'JavaScript & Async': [
    {
      questionText: 'In the browser event loop, which queue has higher priority after the current call stack empties?',
      options: ['Macrotask queue (setTimeout)', 'Microtask queue (Promise callbacks)', 'requestAnimationFrame queue', 'Idle callback queue'],
      correctAnswer: 1,
      explanation: 'All pending microtasks drain completely before the event loop moves to the next macrotask.'
    },
    {
      questionText: 'Which Promise combinator settles as soon as ALL input promises fulfill, or rejects immediately if any single promise rejects?',
      options: ['Promise.allSettled()', 'Promise.all()', 'Promise.any()', 'Promise.race()'],
      correctAnswer: 1,
      explanation: 'Promise.all() fulfills once every promise resolves and short-circuits on the first rejection.'
    },
    {
      questionText: 'What is a closure in JavaScript?',
      options: ['A syntax error in strict mode', 'A function bundled with references to its surrounding lexical environment', 'A method that deletes local variables', 'A synchronous network request'],
      correctAnswer: 1,
      explanation: 'Closures let inner functions retain access to outer scope variables even after the outer function returns.'
    },
    {
      questionText: 'Why is event delegation on a parent container useful for dynamic lists?',
      options: ['It prevents CSS inheritance', 'A single listener handles events for existing and future child elements', 'It forces synchronous rendering', 'It converts JSON to XML'],
      correctAnswer: 1,
      explanation: 'Event delegation uses bubbling so dynamically inserted children work without attaching new listeners.'
    },
    {
      questionText: 'Which operator safely returns the right-hand operand only when the left-hand operand is `null` or `undefined`?',
      options: ['Logical OR (||)', 'Nullish coalescing (??)', 'Optional chaining (?.)', 'Bitwise OR (|)'],
      correctAnswer: 1,
      explanation: 'Nullish coalescing (??) preserves falsy values such as 0, false, and empty strings.'
    },
    {
      questionText: 'What does `async` before a JavaScript function declaration guarantee about its return value?',
      options: ['It runs in a separate OS thread', 'It always returns a Promise', 'It executes synchronously', 'It disables try/catch blocks'],
      correctAnswer: 1,
      explanation: 'An async function automatically wraps non-promise return values in a resolved Promise.'
    },
    {
      questionText: 'Which `fetch()` behavior surprises developers when a server returns HTTP 404 or 500?',
      options: ['fetch() throws a network TypeError', 'fetch() resolves normally with `response.ok === false`', 'fetch() retries automatically 10 times', 'fetch() returns undefined'],
      correctAnswer: 1,
      explanation: 'fetch() only rejects on network failures; HTTP error statuses resolve with response.ok set to false.'
    },
    {
      questionText: 'Which array method creates a new array by transforming every element without mutating the original array?',
      options: ['forEach()', 'map()', 'splice()', 'sort()'],
      correctAnswer: 1,
      explanation: 'Array.prototype.map() returns a fresh array of mapped elements while leaving the source array untouched.'
    },
    {
      questionText: 'What does `JSON.parse()` throw if passed malformed JSON text?',
      options: ['TypeError', 'SyntaxError', 'RangeError', 'ReferenceError'],
      correctAnswer: 1,
      explanation: 'Invalid JSON syntax causes JSON.parse() to throw a SyntaxError.'
    },
    {
      questionText: 'How do you prevent race conditions or memory leaks when cancelling an in-flight `fetch` request?',
      options: ['setTimeout(0)', 'AbortController and its signal', 'window.reload()', 'delete window.fetch'],
      correctAnswer: 1,
      explanation: 'Passing an AbortController signal to fetch allows aborting obsolete requests cleanly.'
    }
  ],
  'Data Structures': [
    {
      questionText: 'What is the average-case time complexity for looking up a key in a well-distributed hash table?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctAnswer: 0,
      explanation: 'Hash tables compute the bucket index directly in O(1) expected time.'
    },
    {
      questionText: 'Which graph traversal algorithm guarantees finding the shortest path in an unweighted graph?',
      options: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Topological Sort', 'Binary Search'],
      correctAnswer: 1,
      explanation: 'BFS visits vertices in increasing distance layers from the starting vertex.'
    },
    {
      questionText: 'Which traversal order visits a Binary Search Tree’s nodes in ascending sorted order?',
      options: ['Pre-order', 'In-order', 'Post-order', 'Level-order'],
      correctAnswer: 1,
      explanation: 'In-order traversal (Left, Root, Right) outputs keys in non-decreasing order for a BST.'
    },
    {
      questionText: 'Which data structure follows Last-In, First-Out (LIFO) ordering and underpins function call stacks?',
      options: ['Queue', 'Stack', 'Min-Heap', 'Trie'],
      correctAnswer: 1,
      explanation: 'A Stack pushes and pops from the top, matching LIFO function call frames.'
    },
    {
      questionText: 'What is the worst-case time complexity of Merge Sort on an array of n elements?',
      options: ['O(n)', 'O(n log n)', 'O(n^2)', 'O(log n)'],
      correctAnswer: 1,
      explanation: 'Merge Sort splits in O(log n) levels and merges in O(n) per level, yielding O(n log n) worst case.'
    },
    {
      questionText: 'Which data structure provides O(1) access to the minimum element and O(log n) insertion?',
      options: ['Linked List', 'Min-Heap (Priority Queue)', 'Stack', 'Adjacency List'],
      correctAnswer: 1,
      explanation: 'A binary Min-Heap maintains the smallest element at the root and rebalances in O(log n).'
    },
    {
      questionText: 'What is the time complexity of searching for a value in a sorted array using Binary Search?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctAnswer: 1,
      explanation: 'Binary Search halves the search space each comparison, completing in O(log n) time.'
    },
    {
      questionText: 'Which data structure follows First-In, First-Out (FIFO) ordering?',
      options: ['Stack', 'Queue', 'Binary Tree', 'Hash Set'],
      correctAnswer: 1,
      explanation: 'A Queue enqueues elements at the back and dequeues from the front in FIFO order.'
    },
    {
      questionText: 'What data structure is specialized for prefix-based string searches like autocomplete?',
      options: ['Trie (Prefix Tree)', 'Doubly Linked List', 'Circular Buffer', 'Max-Heap'],
      correctAnswer: 0,
      explanation: 'A Trie stores characters along tree edges so prefix lookups run in O(L) where L is prefix length.'
    },
    {
      questionText: 'In an undirected graph with V vertices and E edges, what is the space complexity of an adjacency list?',
      options: ['O(V^2)', 'O(V + E)', 'O(E^2)', 'O(log V)'],
      correctAnswer: 1,
      explanation: 'An adjacency list stores one entry per vertex and two edge references per undirected edge: O(V + E).'
    }
  ]
};

async function seedDatabase(options = {}) {
  const adminName = options.adminName || process.env.ADMIN_NAME || 'Alex Morgan';
  const adminEmail = options.adminEmail || process.env.ADMIN_EMAIL;
  const adminPassword = options.adminPassword || process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in environment variables to seed the admin account.');
  }

  let admin = await User.findOne({ email: adminEmail.toLowerCase() });
  if (!admin) {
    admin = await User.create({
      name: adminName,
      email: adminEmail.toLowerCase(),
      password: adminPassword,
      role: 'admin',
      bio: 'QUIZLY Platform Administrator',
      status: 'active'
    });
  }

  let categoriesCreated = 0;
  let questionsCreated = 0;

  for (const catData of SEED_CATEGORIES) {
    let category = await Category.findOne({ name: catData.name });
    if (!category) {
      category = await Category.create(catData);
      categoriesCreated += 1;
    }

    const existingCount = await Question.countDocuments({ category: category._id });
    if (existingCount === 0) {
      const questions = (SEED_QUESTIONS_BY_CATEGORY[catData.name] || []).map((q) => ({
        category: category._id,
        questionText: q.questionText,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation
      }));
      if (questions.length > 0) {
        await Question.insertMany(questions);
        questionsCreated += questions.length;
      }
    }
  }

  return {
    adminEmail: admin.email,
    categoriesCreated,
    questionsCreated
  };
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase())
    .then((summary) => {
      console.log('Seed completed:', summary);
      return mongoose.disconnect();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDatabase, SEED_CATEGORIES, SEED_QUESTIONS_BY_CATEGORY };
