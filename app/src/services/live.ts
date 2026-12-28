import { createClient, type Session } from '@supabase/supabase-js';
import { makeFoods } from './off';
import type { Services, User } from './types';

// Both values are public by design: the database is protected by row-level security.
const URL_ = 'https://prbiamjkonyaoiwxinwd.supabase.co';
const KEY = 'sb_publishable_Xm_aU5RbSD1MMiPXTw7IZA_-A8jmDTe';

export function liveServices(): Services {
  const sb = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'mc_auth' } });
  const user = (s: Session | null): User | null => s?.user ? {
    id: s.user.id, email: s.user.email || '',
    name: s.user.user_metadata?.full_name || s.user.user_metadata?.name || (s.user.email || '').split('@')[0] || 'You',
    avatar: s.user.user_metadata?.avatar_url,
  } : null;
  const call = async (fn: string, body: unknown) => {
    const { data } = await sb.auth.getSession(), token = data.session?.access_token;
    if (!token) throw new Error('Sign in to use AI.');
    return fetch(`${URL_}/functions/v1/${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, apikey: KEY }, body: JSON.stringify(body || {}) });
  };
  return {
    demo: false,
    auth: {
      onChange(cb) {
        sb.auth.getSession().then(({ data }) => cb(user(data.session)));
        const { data } = sb.auth.onAuthStateChange((_e, s) => cb(user(s)));
        return () => data.subscription.unsubscribe();
      },
      async signInWithGoogle() { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }); if (error) throw error; },
      async signInWithEmail(email, password) { const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error; },
      async signOut() { await sb.auth.signOut(); },
      async deleteAccount() { const r = await call('delete-account', {}); if (r.ok) await sb.auth.signOut().catch(() => {}); return r.ok; },
    },
    sync: {
      async pull() { const { data, error } = await sb.from('app_data').select('data, updated_at').maybeSingle(); if (error) throw error; return data as any; },
      async stamp() { const { data, error } = await sb.from('app_data').select('updated_at').maybeSingle(); if (error) throw error; return data ? data.updated_at : null; },
      async push(id, d) { const { data, error } = await sb.from('app_data').upsert({ user_id: id, data: d }, { onConflict: 'user_id' }).select('updated_at').single(); if (error) throw error; return data.updated_at; },
    },
    ai: { async meal(req) { const r = await call('meal-ai', req); return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) }; },
      async send(req) { const r = await call('ai-proxy', req); return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) }; } },
    foods: makeFoods(async (q) => { const r = await call('ai-proxy', { off_query: q }); if (!r.ok) throw new Error('Open Food Facts could not be reached.'); return (await r.json()).products || []; }),
  };
}
