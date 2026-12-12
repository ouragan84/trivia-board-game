import { PhoneRoom } from "@/components/phone-room";

export default async function Controller({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <PhoneRoom code={code.toUpperCase()} />;
}
