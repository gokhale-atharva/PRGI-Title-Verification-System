export interface User {
  id: number;
  email: string;
  full_name: string | null;
  organization: string | null;
  phone: string | null;
  default_publication_state: string | null;
  default_publication_district: string | null;
  is_email_verified: boolean;
  is_admin: boolean;
  created_at: string;
}

export interface UserSignup {
  email: string;
  password: string;
  full_name?: string;
  organization?: string;
  phone?: string;
  default_publication_state?: string;
  default_publication_district?: string;
}

export interface UserLogin {
  email: string;
  password: string;
}

export interface UserProfileUpdate {
  full_name?: string;
  organization?: string;
  phone?: string;
  default_publication_state?: string;
  default_publication_district?: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
  dev_verification_code?: string | null;
}

export interface ForgotPasswordResponse {
  detail: string;
  dev_reset_code?: string | null;
}

export interface MyTitle {
  id: number;
  title: string;
  status: string;
  language: string | null;
  periodicity: string | null;
  registration_date: string | null;
  created_at: string;
}

export interface TitleSubmission {
  title: string;
  language: string;
  periodicity: string;
  owner?: string;
  publisher?: string;
  publication_state?: string;
  publication_district?: string;
}

export interface SignalScores {
  phonetic: number;
  edit_distance: number;
  token_overlap: number;
  semantic: number;
  combined: number;
}

export interface MatchedTitle {
  title: string;
  status: string;
  language: string | null;
  periodicity: string | null;
  registration_date: string | null;
  submitted_at: string | null;
  scores: SignalScores;
}

export interface PendingTitle {
  id: number;
  title: string;
  language: string | null;
  periodicity: string | null;
  publication_state: string | null;
  publication_district: string | null;
  owner: string | null;
  publisher: string | null;
  created_at: string;
  submitter_email: string | null;
}

export interface RuleViolation {
  rule: string;
  reason: string;
  matched_title: string | null;
}

export interface VerificationResult {
  submitted_title: string;
  verdict: "accepted" | "rejected";
  verification_probability: number;
  max_similarity_percent: number;
  threshold: number;
  rule_violations: RuleViolation[];
  top_matches: MatchedTitle[];
}
