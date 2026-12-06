export type Role = 'ROLE_ATTENDEE' | 'ROLE_HOST' | 'ROLE_ADMIN';

export interface User {
  id: number;
  email: string;
  fullName: string;
  phone?: string;
  role: Role;
  kycStatus?: string;
  razorpayAccountId?: string;
}

export interface TicketTier {
  id: number;
  name: string;
  price: number;
  totalCapacity: number;
  reservedCount: number;
  soldCount: number;
  availableSeats: number;
}

export interface EventDetail {
  id: number;
  hostId: number;
  hostName: string;
  hostBusinessName?: string;
  title: string;
  descriptionMarkdown: string;
  venueName: string;
  venueAddress: string;
  venueLatitude: number;
  venueLongitude: number;
  startTime: string;
  endTime: string;
  escrowReleaseTime: string;
  status: 'DRAFT' | 'PENDING_VERIFICATION' | 'VERIFIED_LIVE' | 'COMPLETED' | 'CANCELED' | 'FROZEN_DISPUTE' | 'RELEASED_SETTLED';
  venueBookingProofUrl: string;
  ticketTiers: TicketTier[];
  totalTicketsSold: number;
  checkedInCount: number;
  disputeCount: number;
  goingCount?: number;
  pendingCount?: number;
  requiresApproval?: boolean;
  coverIndex?: number;
  coverTemplate?: string | null;
  category?: string | null;
  registrationQuestions?: RegistrationQuestion[];
  hostTagline?: string | null;
}

export type QuestionType = 'short' | 'long' | 'one' | 'multi' | 'checkbox' | 'terms'
  | 'linkedin' | 'github' | 'x' | 'instagram' | 'website' | 'phone' | 'company' | 'title';

export interface RegistrationQuestion {
  id: string;
  type: QuestionType;
  label: string;
  required: boolean;
  options?: string[];
}

export interface RegistrationAnswer {
  id: string;
  label: string;
  type: QuestionType;
  value: string | string[] | boolean;
}

export type TicketStatus = 'PAID_HELD_IN_ESCROW' | 'CHECKED_IN' | 'DISPUTE_FROZEN' | 'AUTO_REFUNDED' | 'SETTLED_RELEASED'
  | 'PENDING_APPROVAL' | 'GOING' | 'DECLINED';

export interface Ticket {
  id: number;
  ticketNumber: string;
  eventId: number;
  eventTitle: string;
  venueName: string;
  venueAddress: string;
  venueLatitude: number;
  venueLongitude: number;
  startTime: string;
  endTime: string;
  tierName: string;
  purchasePrice: number;
  status: TicketStatus;
  qrCodeSignature: string;
  checkedInAt?: string;
  escrowReleaseTime: string;
  idempotencyKey: string;
  hostId?: number;
  hostName?: string;
  eventStatus?: EventDetail['status'];
  escrowStatus?: EscrowBreakdown['escrowStatus'] | null;
  coverIndex?: number;
  coverTemplate?: string | null;
  requiresApproval?: boolean;
  attendeeName?: string | null;
  attendeeEmail?: string | null;
  showProfile?: boolean;
  registrationAnswers?: RegistrationAnswer[] | null;
  createdAt?: string;
  decidedAt?: string | null;
}

export interface EscrowBreakdown {
  eventId: number;
  eventTitle: string;
  hostAccountId: string;
  grossTicketSales: number;
  gatewayFeeAmount: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  netHeldPayout: number;
  escrowStatus: 'ON_HOLD' | 'FROZEN_DISPUTE' | 'RELEASED' | 'REFUNDED';
  onHoldUntil: string;
  secondsRemainingToRelease: number;
  canSelfCancel: boolean;
  hostExternalAccountNote: string;
}

export interface HostProfile {
  id: number;
  panNumber: string;
  bankAccountNumber: string;
  bankIfsc: string;
  businessName: string;
  businessEntityType: string;
  razorpayAccountId?: string;
  kycStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  kycDocumentUrl?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface VenueDispute {
  id: number;
  eventId: number;
  reporterUserId: number;
  ticketId?: number;
  reporterLatitude: number;
  reporterLongitude: number;
  gpsAccuracyMeters: number;
  distanceFromVenueMeters: number;
  photoUrl: string;
  exifCaptureTime?: string;
  exifCameraMake?: string;
  exifCameraModel?: string;
  exifValidationStatus: 'VERIFIED_VALID' | 'SUSPECT_METADATA_MISSING' | 'TAMPERED_TIMESTAMPS';
  reportText: string;
  status: 'PENDING_REVIEW' | 'RESOLVED_SCAM_CONFIRMED' | 'DISMISSED_FALSE_REPORT';
  adminNotes?: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: number;
  entryId: string;
  transactionId: string;
  idempotencyKey: string;
  accountFrom: string;
  accountTo: string;
  amount: number;
  currency: string;
  entryType: string;
  metadataJson?: string;
  createdAt: string;
}

export interface SystemSetting {
  settingKey: string;
  settingValue: string;
  description?: string;
  updatedAt: string;
  updatedBy: string;
}

// ---------------------------------------------------------------- Kaigi features

export type NotificationType = 'REGISTRATION_CONFIRMED' | 'REGISTRATION_PENDING' | 'REGISTRATION_APPROVED'
  | 'REGISTRATION_DECLINED' | 'REGISTRATION_REQUEST' | 'TICKET_PURCHASED' | 'EVENT_REMINDER' | 'EVENT_UPDATE'
  | 'ESCROW_STATUS' | 'HOST_NEW_EVENT' | 'HOST_ANNOUNCEMENT';

export interface AppNotification {
  id: number;
  type: NotificationType;
  category: string;
  title: string;
  body: string;
  eventId?: number | null;
  ticketId?: number | null;
  actorUserId?: number | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationPrefs {
  remindersEnabled: boolean;
  hostUpdatesEnabled: boolean;
  newEventsEnabled: boolean;
  approvalsEnabled: boolean;
  escrowUpdatesEnabled: boolean;
  emailEnabled: boolean;
  inAppEnabled: boolean;
}

export interface HostSummary {
  hostId: number;
  name: string;
  tagline?: string | null;
  initials: string;
  colorIndex: number;
  verified: boolean;
  followerCount: number;
  upcomingCount: number;
  following: boolean;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  eventId?: number | null;
  eventTitle?: string | null;
  createdAt: string;
}

export interface HostPage {
  hostId: number;
  name: string;
  tagline?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  initials: string;
  colorIndex: number;
  verified: boolean;
  memberSince?: string;
  followerCount: number;
  following: boolean;
  isMe: boolean;
  upcoming: EventDetail[];
  past: EventDetail[];
  announcements: Announcement[];
}

export interface Guest { name: string; initials: string; colorIndex: number }
export interface GuestList { goingCount: number; visible: boolean; lockedReason?: string | null; guests: Guest[] }

export interface HostRegistrationRow {
  ticketId: number;
  ticketNumber: string;
  status: TicketStatus;
  userId: number;
  attendeeName: string;
  attendeeEmail: string;
  tierName: string;
  price: number;
  answers?: RegistrationAnswer[] | null;
  showProfile: boolean;
  createdAt: string;
  decidedAt?: string | null;
  checkedInAt?: string | null;
}

export interface HostRegistrations {
  eventId: number;
  eventTitle: string;
  requiresApproval: boolean;
  pendingCount: number;
  goingCount: number;
  registrations: HostRegistrationRow[];
}

export interface RegistrationPayload {
  ticketTierId?: number;
  attendeeName?: string;
  attendeeEmail?: string;
  answers?: Record<string, string | string[] | boolean>;
  showProfile?: boolean;
  idempotencyKey?: string;
}
