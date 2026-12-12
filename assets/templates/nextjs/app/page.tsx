import { Counter } from "@/components/Counter";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";

const LINKS = [
  { href: "https://nextjs.org/docs", label: "Next.js docs" },
  { href: "https://react.dev/learn", label: "Learn React" },
  { href: "https://tailwindcss.com/docs", label: "Tailwind CSS docs" },
];

export default function Home() {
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
          <p className="font-semibold">Next.js + Tailwind</p>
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
          Edit{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-base dark:bg-slate-800">
            app/page.tsx
          </code>{" "}
          and save to see your changes instantly.
        </p>
        <Counter />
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
  );
}
