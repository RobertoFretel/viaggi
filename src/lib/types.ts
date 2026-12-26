import type { ISODateString } from "@astryxdesign/core/utils";

export type Role = "admin" | "member";

export interface MeUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  username: string | null;
  displayUsername: string | null;
}

export interface TripMemberLite {
  userId: string;
  name: string;
  username: string | null;
  image: string | null;
}

export interface TripSummary {
  id: number;
  name: string;
  destination: string;
  description: string;
  startDate: ISODateString | null;
  endDate: ISODateString | null;
  myRole: Role;
  members: TripMemberLite[];
}

export interface Trip extends TripSummary {
  createdBy: string;
  createdAt: string;
}

export interface TripDetailResponse {
  trip: Trip;
  role: Role;
  members: TripMember[];
}

export interface TripMember extends TripMemberLite {
  role: Role;
  joinedAt: string;
}

export interface Invitation {
  id: number;
  tripId: number;
  tripName: string;
  tripDestination: string;
  tripDescription: string;
  startDate: ISODateString | null;
  endDate: ISODateString | null;
  invitedBy: string;
  invitedByName: string;
  invitedByUsername: string | null;
  createdAt: string;
}

export interface SentInvitation {
  id: number;
  invitedUserId: string;
  invitedName: string;
  invitedUsername: string | null;
  invitedBy: string;
  inviterName: string;
  inviterUsername: string | null;
  createdAt: string;
}

export interface Stage {
  id: number;
  tripId: number;
  title: string;
  location: string;
  description: string;
  date: ISODateString;
  time: string;
  imageUrl: string | null;
  createdAt: string;
}

export interface TravelDocument {
  id: number;
  tripId: number;
  stageId: number | null;
  stageTitle: string | null;
  ownerId: string;
  ownerName: string;
  ownerUsername: string | null;
  title: string;
  date: ISODateString;
  time: string;
  notes: string | null;
  fileUrl: string;
  mimeType: string;
  createdAt: string;
  past: boolean;
}