export default async function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Room</h1>
      <p className="text-sm opacity-70">
        Code <span className="font-mono font-semibold">{code.toUpperCase()}</span>
      </p>
      <p className="text-sm opacity-70">
        Lobby and live game UI land in later phases.
      </p>
    </main>
  );
}
