import { TvRoom } from "@/components/tv-room";

export default async function Television({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <TvRoom code={code.toUpperCase()} />;
}
