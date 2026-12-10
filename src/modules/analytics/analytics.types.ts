export interface PageView {
  id: number;
  path: string;
  referrer: string | null;
  user_agent: string | null;
  ip_hash: string;
  session_id: string;
  created_at: Date;
}

export interface PageViewCreateInput {
  path: string;
  referrer?: string;
  userAgent?: string;
  ipHash: string;
  sessionId: string;
}

export interface PageViewStats {
  totalViews: number;
  uniqueVisitors: number;
  viewsByPath: { path: string; count: number }[];
  viewsByDate: { date: string; count: number }[];
}