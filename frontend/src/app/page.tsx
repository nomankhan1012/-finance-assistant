import Link from 'next/link';

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-xl bg-white p-8 shadow-lg ring-1 ring-slate-200">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Revonix<span className="text-primary"> Finance</span>
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Your personal AI-powered finance assistant
          </p>
        </div>
        
        <div className="space-y-4">
          <Link
            href="/login"
            className="flex w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="flex w-full items-center justify-center rounded-lg bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm hover:bg-slate-200 transition-colors"
          >
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}
