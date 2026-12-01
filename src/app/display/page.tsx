import type { Metadata } from "next";
import RoomDisplay from "./room-display";

export const metadata: Metadata = {
  title: "Room Display",
  description: "Live meeting room availability and reservations.",
};

export default function DisplayPage() {
  return <RoomDisplay />;
}