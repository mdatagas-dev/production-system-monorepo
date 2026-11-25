# Best Practice Guide

This document establishes coding standards, conventions, and architectural patterns for this Next.js frontend project. Follow these guidelines to maintain code quality, consistency, and scalability.

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **UI Library**: React 19
- **Styling**: Tailwind CSS 4 + DaisyUI 5
- **Language**: JavaScript/JSX
- **Code Quality**: ESLint + Prettier
- **Package Manager**: npm/bun

---

## 1. Project Structure

### Root Directory Layout

```
project-root/
├── app/                      # Next.js App Router
│   ├── layout.js            # Root layout
│   ├── page.js              # Home page
│   ├── (group-name)/        # Route groups for organization
│   ├── api/                 # API routes (webhooks, public endpoints)
│   ├── loading.js           # Loading UI fallback
│   ├── error.js             # Error boundary
│   └── not-found.js         # 404 page
├── src/
│   ├── components/          # Reusable UI components
│   ├── hooks/               # Custom React hooks
│   ├── lib/                 # Utilities, helpers, constants
│   ├── styles/              # Global styles, Tailwind config
│   └── middleware.js        # Next.js middleware (root level)
├── public/                  # Static assets
├── docs/                    # Documentation
│   ├── history/             # Changelog entries
│   └── references/          # Technical references
├── .env.example             # Environment variables template
├── .env.local               # Local env (gitignored)
├── AGENTS.md                # Agent workflow instructions
├── BEST_PRACTICE.md         # This file
└── DESIGN.md                # UI/design conventions
```

### Components Folder Structure

```
src/components/
├── common/                  # Reusable across app
│   ├── Button.jsx
│   ├── Card.jsx
│   └── Modal.jsx
├── layout/                  # Layout components
│   ├── Header.jsx
│   ├── Sidebar.jsx
│   └── Footer.jsx
└── features/                # Feature-specific components
    ├── Dashboard/
    │   ├── DashboardCard.jsx
    │   └── DashboardChart.jsx
    └── Settings/
        └── SettingsForm.jsx
```

---

## 2. Naming Conventions

### Files & Folders

- **Components**: PascalCase (e.g., `UserProfile.jsx`, `ProductCard.jsx`)
- **Hooks**: camelCase with `use` prefix (e.g., `useAuth.js`, `useFetchData.js`)
- **Utilities/Helpers**: camelCase (e.g., `formatDate.js`, `validateEmail.js`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `API_BASE_URL.js`, `USER_ROLES.js`)
- **Directories**: lowercase, kebab-case for multi-word (e.g., `user-profile`, `api-handlers`)

### Variables & Functions

- **Variables**: camelCase (e.g., `userData`, `isLoading`, `handleClick`)
- **Boolean variables**: Prefix with `is`, `has`, `can`, or `should` (e.g., `isVisible`, `hasError`, `canSubmit`)
- **Functions**: camelCase (e.g., `formatDate()`, `calculateTotal()`)
- **React Components**: PascalCase (e.g., `UserCard()`, `SubmitButton()`)
- **Event handlers**: `handle` + EventName (e.g., `handleClick`, `handleSubmit`, `handleChange`)

### CSS Classes (Tailwind)

- Name utility classes by their **purpose**, not appearance: `btn-primary` not `blue-rounded-button`
- Use semantic naming: `text-muted` instead of `text-gray-500`
- Follow pattern: `[context][element][variant]` (e.g., `card-header-active`)
- Group related utilities with the Prettier Tailwind plugin for consistent ordering

---

## 3. Component Patterns & Composition

### Functional Components Only

Always write functional components; class components are deprecated in React 19.

```javascript
// ✅ Correct
export function UserCard({ user, onSelect }) {
  return (
    <div className="card">
      <h2>{user.name}</h2>
      <button onClick={onSelect}>Select</button>
    </div>
  );
}

// ❌ Wrong
class UserCard extends React.Component {
  // ...
}
```

### Component Composition Over Inheritance

Compose smaller components instead of building large monolithic ones.

```javascript
// ✅ Correct: Small, composable components
export function Card({ children, className }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function UserProfile({ user }) {
  return (
    <Card>
      <Avatar src={user.avatar} />
      <UserInfo user={user} />
      <ActionButtons userId={user.id} />
    </Card>
  );
}
```

### Props Interface

Keep props focused and minimal. If a component needs many props, consider breaking it down.

```javascript
// ✅ Correct
export function Button({ label, onClick, variant = 'primary', disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`btn btn-${variant}`}
    >
      {label}
    </button>
  );
}

// ❌ Wrong: Too many props
export function Button({ label, onClick, variant, size, color, bg, border, ... }) {
  // Too complex
}
```

### DaisyUI Component Usage

Use DaisyUI components as base and extend with Tailwind utilities.

```javascript
// ✅ Correct: DaisyUI + Tailwind
export function SuccessCard({ message }) {
  return (
    <div className="alert alert-success shadow-lg">
      <div>
        <svg className="h-6 w-6 flex-shrink-0 stroke-current" fill="none" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>{message}</span>
      </div>
    </div>
  );
}
```

---

## 4. React Hooks Best Practices

### Hook Rules

1. Call hooks only at the top level of a function component (not inside loops, conditions, or nested functions)
2. Only call hooks from React functional components or custom hooks
3. Always include all referenced values in dependency arrays for `useEffect`
4. Use `eslint-plugin-react-hooks` to catch violations

```javascript
// ✅ Correct
export function UserProfile({ userId }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    fetchUser(userId).then(setUser);
  }, [userId]); // userId in dependency array

  return <div>{user?.name}</div>;
}

// ❌ Wrong: Hook inside condition
export function BadComponent({ id }) {
  if (id) {
    const [value, setValue] = useState(''); // ❌ Breaks rules
  }
}

// ❌ Wrong: Missing dependency
export function BadEffect({ userId }) {
  useEffect(() => {
    fetchUser(userId); // userId used but not in array
  }, []); // ❌ Will use stale userId
}
```

### Custom Hooks

Extract reusable logic into custom hooks with the `use` prefix.

```javascript
// ✅ Correct: Custom hook for reusable logic
export function useUser(userId) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!userId) return;
    
    fetchUser(userId)
      .then(setUser)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [userId]);

  return { user, loading, error };
}

// Usage
export function UserProfile({ userId }) {
  const { user, loading, error } = useUser(userId);
  
  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;
  
  return <div>{user?.name}</div>;
}
```

### React 19 Auto-Memoization

React 19 automatically memoizes components, reducing unnecessary re-renders. Use `useMemo` and `useCallback` only when profiling shows specific performance issues.

```javascript
// Usually not needed in React 19
// ❌ Over-optimization
export function List({ items, onSelect }) {
  const handleClick = useCallback((id) => onSelect(id), [onSelect]); // Often unnecessary
  
  return items.map(item => (
    <Item key={item.id} onClick={() => handleClick(item.id)} />
  ));
}

// ✅ Simpler is better (React 19 handles optimization)
export function List({ items, onSelect }) {
  return items.map(item => (
    <Item key={item.id} onClick={() => onSelect(item.id)} />
  ));
}
```

---

## 5. State Management

### When to Use Context API

Use React Context API for:
- Application theme (light/dark mode)
- User authentication state
- Simple global data without frequent updates

```javascript
// ✅ Correct: Theme context
export const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState('light');

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
```

### When to Use External Libraries

Consider Redux, Zustand, or Jotai for:
- Complex state with many interconnected values
- State with complex update logic
- Large-scale applications with many developers

### State Colocation

Keep state as close as possible to where it's used to minimize re-renders.

```javascript
// ✅ Correct: State at component level
export function SearchUsers() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);

  const handleSearch = async (q) => {
    setQuery(q);
    const data = await fetchUsers(q);
    setResults(data);
  };

  return (
    <div>
      <input value={query} onChange={(e) => handleSearch(e.target.value)} />
      {results.map(user => <UserCard key={user.id} user={user} />)}
    </div>
  );
}
```

---

## 6. Styling with Tailwind CSS & DaisyUI

### Mobile-First Approach

Always start with base styles for mobile, then use responsive prefixes (`sm:`, `md:`, `lg:`, `xl:`, `2xl:`) for larger screens.

```jsx
// ✅ Correct: Mobile-first
export function Card({ children }) {
  return (
    <div className="
      w-full px-4 py-6
      sm:w-96 sm:px-6
      md:max-w-2xl lg:max-w-4xl
      rounded-lg shadow-md bg-white
    ">
      {children}
    </div>
  );
}

// ❌ Wrong: Desktop-first
export function Card({ children }) {
  return (
    <div className="
      lg:w-96 lg:px-6
      rounded-lg shadow-md bg-white
    ">
      {children}
    </div>
  );
}
```

### Class Organization

Order Tailwind utilities: layout → sizing → typography → colors → states → responsive.

```jsx
// ✅ Correct order
<button className="
  flex items-center justify-center
  w-full h-12 px-4
  text-base font-semibold text-white
  bg-blue-600 rounded-lg
  hover:bg-blue-700 focus:outline-none focus:ring-2
  disabled:bg-gray-400 disabled:cursor-not-allowed
  md:w-auto lg:text-lg
" />
```

### Extracting Complex Styles

Use `@apply` or component extraction for repeated patterns.

```jsx
// ✅ Global CSS with @apply
// styles/globals.css
@layer components {
  .btn-primary {
    @apply px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700;
  }
  
  .card {
    @apply bg-white rounded-lg shadow-md p-4;
  }
}

// Then use in JSX
<button className="btn-primary">Click me</button>
```

### DaisyUI Components

Use DaisyUI's pre-built components as base, extend with Tailwind utilities.

```jsx
// ✅ Correct: DaisyUI + Tailwind
export function FormGroup({ label, children }) {
  return (
    <div className="form-control w-full max-w-xs">
      <label className="label">
        <span className="label-text font-semibold">{label}</span>
      </label>
      {children}
    </div>
  );
}
```

---

## 7. Performance Optimization

### Image Optimization

Always use Next.js `next/image` instead of `<img>` tags for automatic optimization.

```jsx
// ✅ Correct
import Image from 'next/image';

export function UserAvatar({ src, alt }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={64}
      height={64}
      className="rounded-full"
      priority={false}
    />
  );
}

// ❌ Wrong
export function UserAvatar({ src, alt }) {
  return <img src={src} alt={alt} className="w-16 h-16 rounded-full" />;
}
```

### Code Splitting

Use `next/dynamic` for lazy-loading heavy components.

```javascript
// ✅ Correct: Dynamic import
import dynamic from 'next/dynamic';

const ChartComponent = dynamic(() => import('./Chart'), {
  loading: () => <div>Loading chart...</div>,
  ssr: false,
});

export function Dashboard() {
  return (
    <div>
      <ChartComponent />
    </div>
  );
}
```

### Font Optimization

Use `next/font` for self-hosted fonts.

```javascript
// ✅ Correct
import { Inter, Playfair_Display } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });
const playfair = Playfair_Display({ subsets: ['latin'] });

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.className}>
      <body>{children}</body>
    </html>
  );
}
```

---

## 8. API Routes & Data Fetching

### Route Handler Best Practices

Keep API routes focused on their responsibility: webhooks, public endpoints, file uploads.

```javascript
// ✅ Correct: API route with proper error handling
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Validate input
    if (!body.email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      );
    }

    // Process
    const user = await createUser(body.email);
    
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error('Error creating user:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// ✅ Always verify authentication (even with middleware)
export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser(request);
  
  if (!user) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  // Process...
}
```

### Input Validation

Validate and sanitize all client input using schema validation (Zod, Joi).

```javascript
// ✅ Correct: Schema validation
import { z } from 'zod';

const userSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  age: z.number().int().min(0).max(120),
});

export async function POST(request: NextRequest) {
  const body = await request.json();
  
  try {
    const validatedData = userSchema.parse(body);
    // Process validatedData...
  } catch (error) {
    return NextResponse.json(
      { error: 'Validation failed', details: error.errors },
      { status: 400 }
    );
  }
}
```

### Error Handling

Distinguish between expected errors (4xx) and unexpected errors (5xx) with consistent response format.

```javascript
// ✅ Correct: Consistent error format
export async function GET(request: NextRequest) {
  try {
    const data = await fetchData();
    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        { error: error.message, code: 'VALIDATION_ERROR' },
        { status: 400 }
      );
    }
    
    if (error instanceof NotFoundError) {
      return NextResponse.json(
        { error: 'Not found', code: 'NOT_FOUND' },
        { status: 404 }
      );
    }

    // Unexpected error
    console.error('Unexpected error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
```

---

## 9. Environment Variables

### Classification

- **Public** (visible to browser): Prefix with `NEXT_PUBLIC_` (e.g., `NEXT_PUBLIC_API_URL`)
- **Private** (server-side only): No prefix (e.g., `DATABASE_URL`, `API_SECRET`)

```javascript
// ✅ Correct
const publicUrl = process.env.NEXT_PUBLIC_API_URL; // Available in browser
const apiSecret = process.env.API_SECRET; // Server-side only

// ❌ Wrong
const secret = process.env.DATABASE_URL; // If exposed, breaks security
process.env.NEXT_PUBLIC_API_SECRET; // Secrets should never be public
```

### File Management

```bash
# .env.example (commit to repo)
NEXT_PUBLIC_API_URL=https://api.example.com
DATABASE_URL=
JWT_SECRET=

# .env.local (add to .gitignore, never commit)
DATABASE_URL=postgresql://...
JWT_SECRET=super-secret-key
```

### Validation

Validate environment variables at application startup.

```javascript
// ✅ Correct: Validate at startup
const requiredEnvVars = ['DATABASE_URL', 'API_SECRET'];

requiredEnvVars.forEach(envVar => {
  if (!process.env[envVar]) {
    throw new Error(`Missing required environment variable: ${envVar}`);
  }
});
```

---

## 10. Accessibility (A11y)

### Semantic HTML

Always prefer semantic HTML elements over generic `<div>` and `<span>`.

```jsx
// ✅ Correct: Semantic HTML
export function Navigation() {
  return (
    <nav>
      <ul>
        <li><a href="/home">Home</a></li>
        <li><a href="/about">About</a></li>
      </ul>
    </nav>
  );
}

// ❌ Wrong: Non-semantic
export function Navigation() {
  return (
    <div>
      <div><span onClick={() => navigate('/home')}>Home</span></div>
    </div>
  );
}
```

### ARIA Labels & Roles

Use ARIA labels for screen readers when semantic HTML isn't enough.

```jsx
// ✅ Correct: ARIA labels
export function IconButton({ icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="btn btn-circle"
    >
      {icon}
    </button>
  );
}

// ✅ Correct: ARIA attributes
export function Alert({ message }) {
  return (
    <div role="alert" aria-live="polite" className="alert alert-warning">
      {message}
    </div>
  );
}
```

### Keyboard Navigation

Ensure all interactive elements are focusable and keyboard accessible.

```jsx
// ✅ Correct: Focusable button
<button className="btn" onClick={handleClick}>
  Click me
</button>

// ❌ Wrong: Non-interactive div
<div onClick={handleClick} className="cursor-pointer">
  Click me
</div>

// ✅ If using div, add role and tabIndex
<div
  role="button"
  tabIndex={0}
  onClick={handleClick}
  onKeyDown={(e) => e.key === 'Enter' && handleClick()}
  className="cursor-pointer"
>
  Click me
</div>
```

### Color Contrast

Maintain minimum 4.5:1 contrast ratio for normal text (WCAG AA).

```jsx
// ✅ Correct: Good contrast
<div className="text-gray-900 bg-white">Good contrast</div>

// ❌ Wrong: Poor contrast
<div className="text-gray-400 bg-gray-100">Poor contrast</div>
```

### Focus Management

Manage focus for modals and dynamic content.

```jsx
// ✅ Correct: Focus management
export function Modal({ isOpen, children, onClose }) {
  const firstButtonRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      firstButtonRef.current?.focus();
    }
  }, [isOpen]);

  return isOpen && (
    <div role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <h2 id="modal-title">Dialog Title</h2>
      {children}
      <button ref={firstButtonRef} onClick={onClose}>Close</button>
    </div>
  );
}
```

---

## 11. Testing

### Test Types

- **Unit Tests**: Individual functions, hooks, components
- **Integration Tests**: Component interactions, data flow
- **E2E Tests**: Full user workflows (out of scope for this guide)

### Testing Philosophy

Test what the user observes, not implementation details. Focus on behavior, not code structure.

```javascript
// ✅ Correct: Test behavior
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('SubmitButton', () => {
  it('should call onClick when clicked', async () => {
    const handleClick = jest.fn();
    render(<SubmitButton onClick={handleClick} />);
    
    const button = screen.getByRole('button', { name: /submit/i });
    await userEvent.click(button);
    
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});

// ❌ Wrong: Test implementation details
describe('SubmitButton', () => {
  it('should set state to loading', () => {
    const component = render(<SubmitButton />);
    expect(component.state.isLoading).toBe(true); // Don't test internal state
  });
});
```

### Query Priority

Use queries in this order of preference for accessibility:

1. `getByRole` (most accessible)
2. `getByLabelText`
3. `getByPlaceholderText`
4. `getByText`
5. `getByTestId` (least preferred)

```javascript
// ✅ Correct: Priority-based queries
it('should submit form', async () => {
  render(<LoginForm />);
  
  const emailInput = screen.getByLabelText(/email/i);
  const submitButton = screen.getByRole('button', { name: /submit/i });
  
  await userEvent.type(emailInput, 'user@example.com');
  await userEvent.click(submitButton);
});

// ❌ Wrong: Over-reliance on testId
it('should submit form', () => {
  render(<LoginForm />);
  
  const emailInput = screen.getByTestId('email-input'); // Bad
  const submitButton = screen.getByTestId('submit-btn'); // Bad
});
```

---

## 12. Error Handling & Logging

### Error Boundaries

Use error boundaries for component-level error handling.

```jsx
// ✅ Correct: Error boundary
export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <div className="alert alert-error">Something went wrong</div>;
    }

    return this.props.children;
  }
}
```

### Logging

Log important events and errors, but don't expose sensitive information.

```javascript
// ✅ Correct: Safe logging
console.error('User authentication failed', {
  userId: user.id, // Safe
  timestamp: new Date(),
  // DO NOT log: password, tokens, secrets
});

// ❌ Wrong: Sensitive data exposed
console.error('Auth failed', {
  password: user.password, // ❌ Never log
  token: authToken, // ❌ Never log
});
```

---

## 13. Security

### NEXT_PUBLIC_ Prefix

Remember: anything prefixed with `NEXT_PUBLIC_` is visible to clients.

```javascript
// ✅ Safe to expose
NEXT_PUBLIC_API_URL=https://api.example.com
NEXT_PUBLIC_APP_VERSION=1.0.0

// ❌ Never expose
API_SECRET=my-secret-key
DATABASE_PASSWORD=secure-password
```

### Input Sanitization

Sanitize all user input to prevent XSS attacks.

```jsx
// ✅ Correct: JSX auto-escapes by default
export function UserComment({ comment }) {
  return <p>{comment.text}</p>; // Safe from XSS
}

// ⚠️ Careful: dangerouslySetInnerHTML
export function RichContent({ html }) {
  // Only use if HTML comes from trusted source
  return <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}
```

### CSRF Protection

For API routes that modify state with cookie-based auth, verify Origin header or use CSRF tokens.

```javascript
// ✅ Correct: Verify origin for state-changing operations
export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  
  if (origin !== process.env.NEXT_PUBLIC_APP_URL) {
    return NextResponse.json(
      { error: 'Invalid origin' },
      { status: 403 }
    );
  }

  // Process request...
}
```

---

## 14. Code Review Checklist

Before merging, ensure:

- [ ] Code follows naming conventions
- [ ] Components are properly composed
- [ ] Custom hooks are reusable and well-named
- [ ] No unnecessary dependencies added
- [ ] Responsive design works on mobile/tablet/desktop
- [ ] Accessibility requirements met (WCAG AA)
- [ ] Error handling is comprehensive
- [ ] No sensitive data in logs or comments
- [ ] Performance optimizations applied
- [ ] Tests added/updated and passing
- [ ] Documentation updated
- [ ] History entry created in `docs/history/`

---

## References

- [Next.js 15 Documentation](https://nextjs.org/docs)
- [React 19 Documentation](https://react.dev)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [DaisyUI Documentation](https://daisyui.com)
- [Web Content Accessibility Guidelines (WCAG 2.1)](https://www.w3.org/WAI/WCAG21/quickref/)
- [React Testing Library Documentation](https://testing-library.com/react)
- [ESLint + React Plugin](https://github.com/jsx-eslint/eslint-plugin-react)

## Release Versioning

Use Semantic Versioning (`vMAJOR.MINOR.PATCH`) for the in-app release log:

- Major: incompatible API contracts, required data migrations accompanying contract changes, or replacement of supported role values.
- Minor: new features that preserve existing contracts.
- Patch: compatible bug fixes.

Group related changes in a release card; use separate cards when documenting distinct release increments. Retain published release history, order newest first, and mark only the current version as latest. Describe breaking changes and required upgrade steps explicitly in both Indonesian and English. Development-only edits do not require a new release card per commit.
