import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getUser } from "@/lib/auth";
import { quizCopy } from "@/features/quiz/copy";
import { isUuid } from "@/features/quiz/logic";
import { getRoomForUser } from "@/features/quiz/queries";
import { QuizRoom } from "@/features/quiz/QuizRoom";

export const metadata: Metadata = { title: quizCopy.title };

/** A live quiz room. RLS lets only the host and joined players read it; anyone else gets the not-found hint. */
export default async function QuizRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const user = await getUser();
  const { roomId } = await params;
  if (!isUuid(roomId)) notFound();
  const found = await getRoomForUser(roomId);
  if (!found) notFound();
  return (
    <QuizRoom
      key={roomId}
      roomId={roomId}
      userId={user.id}
      isHost={found.room.host_id === user.id}
      initialRoom={found.room}
      initialPlayers={found.players}
      serverNow={found.serverNow}
    />
  );
}
