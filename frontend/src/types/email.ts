export type UrgencyScore = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type EmailCategory = 'Billing' | 'VIP_Client' | 'Support' | 'Scheduling' | 'Noise';
export type ActionTag = 'flag_VIP' | 'log_sheet' | 'auto_draft' | 'ignore';
export type EmailStatus = 'pending_approval' | 'approved' | 'rejected' | 'auto_logged';

export interface TriagedEmail {
  id: string;
  user_id?: string | null;
  owner_email?: string | null;
  external_message_id?: string | null;
  sender: string;
  subject: string;
  body: string;
  urgency_score: UrgencyScore;
  category: EmailCategory;
  action_tag: ActionTag;
  summary: string;
  suggested_reply: string;
  extracted_entities: Record<string, string | number>;
  status: EmailStatus;
  created_at: string;
}

export interface RawIncomingEmail {
  sender: string;
  subject: string;
  body: string;
  owner_email?: string;
  user_id?: string;
}
