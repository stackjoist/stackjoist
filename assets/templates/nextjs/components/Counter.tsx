"use client";

import { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);

  return (
    <div className="mt-8 flex flex-wrap items-center gap-4">
      <button
        type="button"
        onClick={() => {
          setCount((value) => value + 1);
        }}
        className="min-h-11 rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-safe:transition-colors dark:focus-visible:outline-indigo-400"
      >
        Increment
      </button>
      <p aria-live="polite" className="text-slate-700 dark:text-slate-200">
        Count is {count}
      </p>
    </div>
  );
}
