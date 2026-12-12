export type Role = "USER" | "ADMIN";

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicUser = Omit<UserRecord, "passwordHash">;

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  create(input: Omit<UserRecord, "id" | "createdAt" | "updatedAt">): Promise<UserRecord>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export interface TokenPayload {
  sub: string;
  role: Role;
  email: string;
}

export interface TokenService {
  sign(payload: TokenPayload): Promise<string>;
  verify(token: string): Promise<TokenPayload>;
}

export type EventRecord = {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type EventCreateInput = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
};

export type EventUpdateInput = Partial<EventCreateInput>;

export type EventSortField = "startsAt" | "price" | "name";
export type SortOrder = "asc" | "desc";

export type EventSearchInput = {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
  page: number;
  limit: number;
  sort?: EventSortField;
  order?: SortOrder;
  includePast?: boolean;
};

export interface EventRepository {
  create(input: EventCreateInput): Promise<EventRecord>;
  update(id: string, input: EventUpdateInput): Promise<EventRecord | null>;
  softDelete(id: string): Promise<boolean>;
  findById(id: string, opts?: { includeDeleted?: boolean }): Promise<EventRecord | null>;
  findByCode(code: string): Promise<EventRecord | null>;
  listUpcoming(input: {
    page: number;
    limit: number;
    sort?: EventSortField;
    order?: SortOrder;
    includePast?: boolean;
  }): Promise<{ items: EventRecord[]; total: number }>;
  search(input: EventSearchInput): Promise<{ items: EventRecord[]; total: number }>;
}

export type BookingStatus = "CONFIRMED" | "CANCELLED";

export type BookingRecord = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
  event?: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: string;
    startsAt: Date;
    price: number;
  };
};

export interface BookingRepository {
  book(input: {
    eventId: string;
    userId: string;
    tickets: number;
    now: Date;
  }): Promise<BookingRecord>;
  cancel(input: { bookingId: string; userId: string; now: Date }): Promise<BookingRecord>;
  listByUser(userId: string): Promise<BookingRecord[]>;
  addSeats(input: { eventId: string; seats: number }): Promise<EventRecord>;
}
