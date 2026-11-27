export interface MeetingRoom {
  id: string;
  name: string;
  capacity: number;
  location: string;
  color: string;
}

export interface Meeting {
  id: string;
  roomId: string;
  title: string;
  department: string;
  organizer: string;
  start: string;
  end: string;
}