import { useState } from 'react';
import { raw, services, set } from './state/store';
import { Button, Field, Shimmer } from './ui/kit';

/** Google sends people back here with the reason in the address. */
function returned(): 'invite' | 'other' | null {
  const p = new URLSearchParams(location.hash.slice(1) || location.search), d = `${p.get('error_code') || ''} ${p.get('error_description') || ''}`.toLowerCase();
  if (!p.get('error')) return null;
  return /signup|not allowed|database error saving new user/.test(d) ? 'invite' : 'other';
}
const why = (m: string) => { const e = m.toLowerCase(); return e.includes('invalid login') ? 'Wrong email or password.' : /rate limit|too many/.test(e) ? 'Too many tries. Wait a few minutes.' : /fetch|network/.test(e) ? 'Can’t reach the server. Check your connection.' : m; };
export const Splash = () => <div className="auth" role="status" aria-label="Loading"><div><Shimmer h={48} w={48} /><Shimmer h={26} w="60%" /><Shimmer h={58} /></div></div>;
export function AuthGate({ state = returned() }: { state?: 'invite' | 'other' | null }) {
  const [inv, setInv] = useState(state === 'invite'), [err, setErr] = useState(state === 'other' ? 'Google sign-in didn’t finish. Try again.' : ''), [busy, setBusy] = useState(false), [mail, setMail] = useState(false), [f, setF] = useState({ e: '', p: '' });
  const go = async (run: () => Promise<void>) => { setBusy(true); setErr(''); try { await run(); } catch (e: any) { if (/signups? not allowed|signup/i.test(e?.message)) setInv(true); else setErr(why(e?.message || 'Something went wrong. Try again.')); } finally { setBusy(false); } };
  return <main className="auth"><div><img src="icon-192.png" alt="" width={56} height={56} style={{ borderRadius: 'min(var(--radius-card),16px)' }} />
    {inv ? <><h1 className="h1">This account isn’t on the list yet</h1><p className="dim">MacroChat is invite-only. Ask whoever invited you to add the Google account you just used, then sign in again. If you were invited with another address, pick that one instead.</p><Button kind="primary" onClick={() => { history.replaceState(null, '', location.pathname); setInv(false); }}>Use another account</Button></> : <>
      <div className="stack g8"><h1 className="h1">MacroChat</h1><p className="dim">Food and workouts in one log. Invite-only.</p></div>
      <Button kind="primary" disabled={busy} style={{ minHeight: 56 }} onClick={() => go(() => services.auth.signInWithGoogle())}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="currentColor" d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5a4.7 4.7 0 0 1-2 3.1v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.5ZM12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5a6 6 0 0 1-9-3.2H3.100v2.600A10 10 0 0 0 12 22ZM6.400 13.900a6 6 0 0 1 0-3.800V7.500H3.100a10 10 0 0 0 0 9l3.300-2.600ZM12 6c1.500 0 2.800.500 3.800 1.500l2.900-2.900A10 10 0 0 0 3.100 7.500l3.300 2.600A6 6 0 0 1 12 6Z" /></svg>{busy ? 'Opening Google' : 'Continue with Google'}</Button>
      {err && <div className="notice bad" role="alert"><span>{err}</span></div>}
      {mail ? <form className="stack g12" onSubmit={(e) => { e.preventDefault(); go(() => services.auth.signInWithEmail(f.e, f.p)); }}><Field label="Email" type="email" autoComplete="email" value={f.e} onChange={(e) => setF({ ...f, e: e.target.value })} /><Field label="Password" type="password" autoComplete="current-password" value={f.p} onChange={(e) => setF({ ...f, p: e.target.value })} /><Button type="submit" disabled={busy || !f.e || !f.p}>Sign in</Button><Button kind="ghost" onClick={() => { raw.set('mc_local_only', '1'); set({ localOnly: true }); }}>Use this device only, without an account</Button></form> : <Button kind="ghost" onClick={() => setMail(true)}>Other ways in</Button>}</>}
  </div></main>;
}
