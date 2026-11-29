import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../supabaseClient';

export default function BecomeInfluencer() {
  const { user, switchRole } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (!user.canInfluence) {
        values.handle = values.handle.trim().replace(/^@/, '');
        values.post_rate = Number(values.post_rate);
        const result = await supabase.rpc('activate_influencer', values);
        if (result.error) throw result.error;
      }
      await switchRole('creator');
      navigate('/creator/dashboard', { replace:true });
    } catch (err) {
      setError(err.message || 'Your profile could not be activated. Please try again.');
    } finally { setBusy(false); }
  }
  return <DashboardLayout><section className="mx-auto max-w-3xl">
    <Link to="/brand/discover" className="text-sm text-violet-600">← Discover</Link>
    <h1 className="mt-5 mb-2 text-3xl font-bold">{user.canInfluence ? 'Your influencer workspace' : 'Become an influencer'}</h1>
    <p className="mb-6 text-gray-500">{user.canInfluence ? 'Your influencer profile is ready.' : 'Tell brands what you create, where to find you, and what a post costs.'}</p>
    <form onSubmit={submit} className="card p-6 sm:p-8 grid gap-5">
      {!user.canInfluence && <>
        <label>Display name<input className="input w-full mt-1" name="display_name" defaultValue={user.name} required /></label>
        <label>Bio<textarea className="input w-full mt-1" name="biography" required /></label>
        <label>Content niche<input className="input w-full mt-1" name="content_niche" placeholder="e.g. Food and travel" required /></label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label>Social platform<select className="input w-full mt-1" name="platform"><option value="instagram">Instagram</option><option value="youtube">YouTube</option><option value="tiktok">TikTok</option></select></label>
          <label>Social handle<input className="input w-full mt-1" name="handle" placeholder="@yourname" maxLength={65} required /></label>
        </div>
        <label>Starting price per post (USD)<input type="number" min="0.01" step="0.01" className="input w-full mt-1" name="post_rate" required /></label>
      </>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button disabled={busy} className="btn btn-primary justify-self-start">{busy ? 'Opening workspace…' : user.canInfluence ? 'Open influencer workspace' : 'Activate influencer profile'}</button>
    </form>
  </section></DashboardLayout>;
}
