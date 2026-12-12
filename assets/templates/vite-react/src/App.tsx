import { useState } from 'react'
import { ThemeSwitcher } from './components/ThemeSwitcher.tsx'

const LINKS = [
  { href: 'https://vite.dev/guide/', label: 'Vite guide' },
  { href: 'https://react.dev/learn', label: 'Learn React' },
  { href: 'https://tailwindcss.com/docs', label: 'Tailwind CSS docs' },
]

function App() {
  const [count, setCount] = useState(0)

  return (
    <div className="flex min-h-svh flex-col bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-slate-900 focus:shadow"
      >
        Skip to content
      </a>

      <header className="border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="font-semibold">Vite + React + Tailwind</p>
          <ThemeSwitcher />
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16"
      >
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">
          Your app starts here
        </h1>
        <p className="mt-4 max-w-prose text-lg text-slate-600 dark:text-slate-300">
          Edit{' '}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-base dark:bg-slate-800">
            src/App.tsx
          </code>{' '}
          and save to see your changes instantly.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setCount((value) => value + 1)
            }}
            className="min-h-11 rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-safe:transition-colors dark:focus-visible:outline-indigo-400"
          >
            Increment
          </button>
          <p aria-live="polite" className="text-slate-700 dark:text-slate-200">
            Count is {count}
          </p>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <nav
          aria-label="Documentation"
          className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6"
        >
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="text-indigo-700 underline underline-offset-4 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </footer>
    </div>
  )
}

export default App
