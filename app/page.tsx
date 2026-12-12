import { Lobby } from "@/components/lobby";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  return <Lobby initialCode={typeof code === "string" ? code : ""} />;
}
