export type Role = "owner" | "admin" | "member";

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  isAdmin?: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  role?: Role;
  createdAt: string;
  boards?: Board[];
  members?: Membership[];
  plan?: "free" | "pro" | "business";
  billingStatus?: "inactive" | "active" | "past_due" | "cancelled";
  brandName?: string | null;
  brandColor?: string | null;
  brandLogoUrl?: string | null;
}

export interface Membership {
  id?: string;
  userId: string;
  role: Role;
  user?: User;
}

export interface Board {
  id: string;
  workspaceId: string;
  name: string;
  backgroundColor: string;
  /** Template id from GET /templates (client, social, website…). */
  template: string;
  portalEnabled?: boolean;
  portalClientName?: string | null;
  createdAt?: string;
  role?: Role;
  lists?: List[];
  labels?: Label[];
  members?: Membership[];
  workspaceMembers?: Membership[];
}

export interface List {
  id: string;
  boardId: string;
  name: string;
  /** Set by templates: the finish list is "done", approval is "review". */
  role?: "intake" | "active" | "review" | "done" | null;
  position: number;
  cards: Card[];
}

export type BlockedOn = "client" | "team" | "other";

export interface Card {
  id: string;
  listId: string;
  title: string;
  description?: string | null;
  position: number;
  dueDate?: string | null;
  priority?: "low" | "medium" | "high" | "urgent";
  estimateMinutes?: number | null;
  isArchived: boolean;
  isCompleted: boolean;
  completedAt?: string | null;
  category: string;
  /** Template-specific values (platforms, caption, proof link…). */
  fields?: Record<string, string | number | string[]> | null;
  clientVisible?: boolean;
  approvalStatus?: ApprovalStatus;
  approvalRequestedAt?: string | null;
  /** Times the client has sent this back for changes. */
  revisionRound?: number;
  /** Set when work can't continue; who it's waiting on. */
  blockedReason?: string | null;
  blockedOn?: BlockedOn | null;
  blockedAt?: string | null;
  /** Why a late card is late (shown to the client). */
  delayReason?: string | null;
  /** AI check of a client request against the project's scope. */
  scopeCheck?: "inside" | "outside" | "unclear" | null;
  scopeReason?: string | null;
  members?: Array<{ userId: string; user: User }>;
  labels?: Array<{ labelId: string; label: Label }>;
  checklists?: Checklist[];
  comments?: Comment[];
}

export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string;
}

export interface Checklist {
  id: string;
  cardId: string;
  title: string;
  items: ChecklistItem[];
}

export interface ChecklistItem {
  id: string;
  checklistId: string;
  title: string;
  isDone: boolean;
  position: number;
}

export interface Comment {
  id: string;
  cardId: string;
  userId: string;
  content: string;
  createdAt: string;
  user: User;
}

export interface Activity {
  id: string;
  action: string;
  user?: User;
  boardId: string;
  cardId?: string | null;
  createdAt: string;
  meta?: Record<string, unknown>;
}

export type ApprovalStatus =
  "none" | "pending" | "approved" | "changes_requested";
export type ClientFeedbackKind =
  "comment" | "approved" | "changes_requested" | "request";

export interface ClientFeedback {
  id: string;
  boardId?: string;
  cardId?: string | null;
  kind: ClientFeedbackKind;
  authorName: string;
  message: string;
  readAt?: string | null;
  createdAt: string;
  /** Set when the comment is about (or pinned on) one of the card's files. */
  fileId?: string | null;
  pinned?: boolean;
  pinX?: number | null;
  pinY?: number | null;
}

/** A client comment pinned to a spot on an image (x, y are 0..1). */
export interface FilePin {
  id: string;
  x: number;
  y: number;
  number: number;
  authorName: string;
  message: string;
  kind: string;
  createdAt: string;
}

export interface PortalSettings {
  enabled: boolean;
  paused?: boolean;
  url: string | null;
  clientName: string | null;
  clientEmail: string | null;
  welcome: string | null;
  allowRequests: boolean;
  weeklyUpdates?: boolean;
  lastAutoUpdateAt?: string | null;
  revisionLimit?: number | null;
  reminders?: boolean;
  /** What the project includes, shown to the client. */
  scope?: string | null;
  plan: "free" | "pro" | "business";
  entitlements: {
    weeklyUpdates?: boolean;
    clientReminders?: boolean;
    clientPortals: number | null;
    portalBranding: boolean;
    whiteLabel: boolean;
  };
  unread: number;
  feedback: ClientFeedback[];
}

export interface InvoiceLine {
  description: string;
  quantity: number;
  unitCents: number;
}

/** A bill sent to the client, as the team sees it. */
export interface Invoice {
  id: string;
  number: string;
  status: "open" | "paid" | "void";
  currency: string;
  lines: Array<InvoiceLine & { extraId?: string }>;
  subtotalCents: number;
  taxRateBp: number;
  taxLabel: string | null;
  taxCents: number;
  totalCents: number;
  fromDetails: string | null;
  toName: string | null;
  toDetails: string | null;
  paymentDetails: string | null;
  notes: string | null;
  dueDate: string | null;
  issuedAt: string;
  paidAt: string | null;
}

/** What the client's portal lists. */
export type PortalInvoiceSummary = Pick<
  Invoice,
  "id" | "number" | "status" | "currency" | "totalCents" | "issuedAt" | "dueDate" | "paidAt"
>;

export type ExtraStatus = "sent" | "approved" | "declined" | "withdrawn";

/** Priced work outside the scope, as the team sees it. */
export interface Extra {
  id: string;
  cardId: string | null;
  title: string;
  note: string | null;
  amountCents: number;
  currency: string;
  extraDays: number | null;
  paymentUrl: string | null;
  status: ExtraStatus;
  respondedBy: string | null;
  respondedAt: string | null;
  declineReason: string | null;
  paidAt: string | null;
  createdAt: string;
}

/** The same, as the client sees it. */
export interface PublicPortalExtra {
  id: string;
  title: string;
  note: string | null;
  amountCents: number;
  currency: string;
  extraDays: number | null;
  status: Exclude<ExtraStatus, "withdrawn">;
  respondedBy: string | null;
  respondedAt: string | null;
  paid: boolean;
  /** Only once accepted and not yet paid. */
  paymentUrl: string | null;
  createdAt: string;
}

export interface PublicPortalCard {
  files?: Array<{
    id: string;
    cardId: string;
    name: string;
    contentType: string;
    size: number;
    createdAt: string;
    url: string;
    clientUploader?: string | null;
    pins?: FilePin[];
  }>;
  id: string;
  title: string;
  description?: string | null;
  category: string;
  dueDate?: string | null;
  isCompleted: boolean;
  completedAt?: string | null;
  approvalStatus: ApprovalStatus;
  approvalRequestedAt?: string | null;
  /** How many times the client has sent this back for changes. */
  revisionRound?: number;
  /** What the team needs from the client before this can continue. */
  waitingOnClient?: string | null;
  /** Why this late item is late, if the team said. */
  delayReason?: string | null;
  checklist: { done: number; total: number };
  /** Client-visible template fields, already labelled by the API. */
  fields?: PortalField[];
  feedback: ClientFeedback[];
}

export interface PortalField {
  key: string;
  label: string;
  type:
    "text" | "longtext" | "url" | "date" | "number" | "select" | "multiselect";
  value: string | number | string[];
}

export interface PublicPortal {
  board: {
    name: string;
    clientName: string | null;
    welcome: string | null;
    allowRequests: boolean;
    /** Revision rounds included per item; null when not set. */
    revisionLimit?: number | null;
    /** What the project includes. */
    scope?: string | null;
    updatedAt: string;
    /** Template wording, e.g. completed "Published", approve "Approve post". */
    workflow?: {
      cardNoun: string;
      completed: string;
      due: string;
      approve: string;
    };
  };
  brand: {
    name: string;
    color: string | null;
    logoUrl: string | null;
    showBadge: boolean;
  };
  stats: {
    total: number;
    completed: number;
    awaitingApproval: number;
    overdue: number;
  };
  lists: Array<{ id: string; name: string; cards: PublicPortalCard[] }>;
  /** Missing while an older API version is still live. */
  extras?: PublicPortalExtra[];
  invoices?: PortalInvoiceSummary[];
  requests: Array<{
    id: string;
    authorName: string;
    message: string;
    createdAt: string;
  }>;
}
