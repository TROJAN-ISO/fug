export default function Home() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-24">
      <h1 className="text-3xl font-semibold">Fug</h1>
      <p className="text-neutral-400">
        Local-first password manager. Phase 0 scaffold: no vault, encryption or authentication is
        implemented yet. Do not store real credentials.
      </p>
    </main>
  );
}
