import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

const emailKey = 'ogisback_confirmation_email';

export default function VerifyEmail() {
  const { isLoggedIn, resendConfirmation } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState(() => sessionStorage.getItem(emailKey) || '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (isLoggedIn) {
      sessionStorage.removeItem(emailKey);
      navigate('/discover', { replace: true });
    }
  }, [isLoggedIn, navigate]);

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function submit(event) {
    event.preventDefault();
    const address = email.trim();
    const resend = event.nativeEvent.submitter?.value === 'resend';
    if (busy || (resend && cooldown)) return;
    setError('');
    setMessage('');
    setBusy(resend ? 'resend' : 'verify');
    try {
      if (resend) {
        await resendConfirmation(address);
        sessionStorage.setItem(emailKey, address);
        setCode('');
        setCooldown(60);
        setMessage('Check your inbox for the latest code.');
      } else {
        const { error: failure } = await supabase.auth.verifyOtp({ email: address, token: code.trim(), type: 'email' });
        if (failure) throw failure;
        setMessage('Email confirmed. Opening Discover…');
      }
    } catch (failure) {
      setError(failure.code === 'otp_expired' ? 'That code is invalid or has expired. Request a new code and try again.' : failure.message || 'Please try again.');
    } finally {
      setBusy('');
    }
  }

  return <main className="min-h-screen grid place-items-center bg-gray-100 dark:bg-[#09090F] p-4">
    <section className="w-full max-w-md rounded-2xl bg-white dark:bg-[#111118] p-7 sm:p-10 shadow-lg">
      <Link to="/discover" aria-label="OgisBack Discover"><Logo size="md" /></Link>
      <Mail aria-hidden="true" className="mt-8 mb-3 text-violet-600" />
      <h1 className="text-2xl font-bold">Confirm your email</h1>
      <p className="text-sm text-gray-600 dark:text-gray-300 mt-2">Enter the code from your OgisBack signup email.</p>
      <form onSubmit={submit} className="grid gap-4 mt-6">
        <label>Email address<input className="join-input" type="email" autoComplete="email" value={email} onChange={e => {setEmail(e.target.value); setCode('');}} required /></label>
        <label>Confirmation code<input className="join-input text-xl tracking-widest" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} value={code} onChange={e => setCode(e.target.value.replace(/\s/g,''))} /></label>
        <button className="join-action join-action-wide" disabled={!!busy || !/^[0-9]{6,10}$/.test(code)}>{busy === 'verify' ? 'Confirming…' : 'Confirm and continue'}</button>
        <button className="text-sm font-semibold text-violet-600 dark:text-violet-300" type="submit" value="resend" disabled={!!busy || cooldown > 0} onClick={() => setCode('')}>{cooldown ? 'Resend in ' + cooldown + 's' : 'Send a new code'}</button>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {message && <p role="status" className="text-sm">{message}</p>}
      </form>
      <Link className="inline-block mt-6 text-sm underline" to="/signup">Back to signup</Link>
    </section>
  </main>;
}
