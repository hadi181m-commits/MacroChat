import type { AppData, DbFood } from '../logic/types';

export interface User { id: string; name: string; email: string; avatar?: string }
export interface AuthService {
  /** undefined while it is still being worked out, null when signed out. */
  onChange(cb: (u: User | null) => void): () => void;
  signInWithGoogle(): Promise<void>;
  signInWithEmail(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Erases the account and its cloud row. Resolves false if the server refused. */
  deleteAccount(): Promise<boolean>;
}
export interface RemoteRow { data: AppData; updated_at: string }
export interface SyncService {
  pull(): Promise<RemoteRow | null>;
  stamp(): Promise<string | null>;
  push(userId: string, data: AppData): Promise<string>;
}
export interface AiRequest {
  model: 'claude-haiku-5-5' | 'claude-sonnet-5-5'; max_tokens: number; system: string;
  messages: { role: 'user' | 'assistant'; content: unknown }[]; tools?: unknown[];
}
export interface AiResponse { ok: boolean; status: number; body: any }
export interface AiService {
  /** Your ai-proxy function. The Anthropic key never reaches the browser. */
  send(req: AiRequest): Promise<AiResponse>;
}
export type BarcodeResult = { status: 'ok'; food: DbFood } | { status: 'notfound' | 'invalid' } | { status: 'nodata'; name: string };
export interface FoodDbService { byBarcode(code: string): Promise<BarcodeResult>; search(q: string): Promise<DbFood[]> }
export interface Services { demo: boolean; auth: AuthService; sync: SyncService; ai: AiService; foods: FoodDbService }
