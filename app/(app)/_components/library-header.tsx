import { SignOutButton } from './sign-out-button';

export function LibraryHeader({ email }: { email: string }) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 md:px-6">
      <p className="shrink-0 font-medium whitespace-nowrap">Demo Creator</p>
      <div className="flex min-w-0 items-center gap-3">
        <p className="truncate text-sm text-muted-foreground">{email}</p>
        <SignOutButton />
      </div>
    </header>
  );
}

export function LibraryHeaderFallback() {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 md:px-6">
      <p className="shrink-0 font-medium whitespace-nowrap">Demo Creator</p>
    </header>
  );
}
