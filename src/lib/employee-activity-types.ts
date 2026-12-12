export type Punch = { date: string; checkIn: string; checkOut: string | null };

export type EmployeeNotice = {
  id: string;
  title: string;
  timestamp: string;
  href: string;
  body?: string;
  read: boolean;
};

export type EmployeeActivity = {
  signedIn: boolean;
  hasPasskey: boolean;
  today: string;
  punches: Punch[];
  notices: EmployeeNotice[];
};

export type Ceremony = "register" | "check-in" | "check-out";
