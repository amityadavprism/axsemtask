import { useEffect, useState } from 'react';
import { apiRequest } from '../api';

function Profile({ user, token, onUpdate, onLogout }) {
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [mobile, setMobile] = useState(user.mobile || '');
  const [bio, setBio] = useState(user.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [avatarPublicId, setAvatarPublicId] = useState(user.avatarPublicId || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    if (!passwordOpen) return undefined;
    function closeOnEscape(event) { if (event.key === 'Escape') setPasswordOpen(false); }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [passwordOpen]);

  async function save(values = { name, email, mobile, bio, avatarUrl, avatarPublicId }) {
    const { response, data } = await apiRequest('/auth/me', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(values) });
    if (!response.ok) throw new Error(data.message || 'Could not update your profile.');
    onUpdate(data.user); return data.user;
  }
  async function saveProfile(event) {
    event.preventDefault(); setBusy(true); setMessage(''); setError('');
    try { await save(); setMessage('Profile updated.'); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function changePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(''); setMessage(''); setBusy(true);
    try {
      if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) throw new Error('Choose an image smaller than 5 MB.');
      const { response: signatureResponse, data: signed } = await apiRequest('/auth/cloudinary-signature', { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
      if (!signatureResponse.ok) throw new Error(signed.message || 'Could not prepare the photo upload.');
      const form = new FormData(); form.append('file', file); form.append('api_key', signed.apiKey); form.append('timestamp', signed.timestamp); form.append('folder', signed.folder); form.append('signature', signed.signature);
      const upload = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, { method: 'POST', body: form });
      const uploaded = await upload.json();
      if (!upload.ok) throw new Error(uploaded.error?.message || 'Photo upload failed.');
      const updated = await save({ name, email, mobile, bio, avatarUrl: uploaded.secure_url, avatarPublicId: uploaded.public_id });
      setAvatarUrl(updated.avatarUrl); setAvatarPublicId(updated.avatarPublicId); setMessage('Profile photo updated.');
    } catch (e) { setError(e.message || 'Photo upload failed.'); }
    finally { setBusy(false); event.target.value = ''; }
  }
  async function removePhoto() {
    setError(''); setMessage(''); setBusy(true);
    try {
      const { response, data } = await apiRequest('/auth/avatar', { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error(data.message || 'Could not remove your profile photo.');
      setAvatarUrl(''); setAvatarPublicId(''); onUpdate(data.user); setMessage(data.message);
    } catch (e) { setError(e.message || 'Could not remove your profile photo.'); }
    finally { setBusy(false); }
  }
  async function updatePassword(event) {
    event.preventDefault(); setPasswordError('');
    if (newPassword !== confirmPassword) { setPasswordError('New passwords do not match.'); return; }
    setPasswordBusy(true);
    try {
      const { response, data } = await apiRequest('/auth/password', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ currentPassword, newPassword }) });
      if (!response.ok) throw new Error(data.message || 'Could not update password.');
      setPasswordOpen(false); setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setMessage('Password updated. Please sign in again.');
      window.setTimeout(onLogout, 900);
    } catch (e) { setPasswordError(e.message); }
    finally { setPasswordBusy(false); }
  }

  return <div className="profile-page"><div className="page-heading"><p className="eyebrow">ACCOUNT</p><h1>Your profile</h1><p>Manage your personal details.</p></div><section className="content-card profile-card">
    <div className="profile-photo-row"><div className="large-avatar">{avatarUrl ? <img src={avatarUrl} alt="Profile" /> : name.slice(0, 1).toUpperCase()}</div><div><strong>{name}</strong><p>JPG or PNG, up to 5 MB</p><div className="profile-photo-actions"><label className="secondary-button">{busy ? 'Uploading…' : 'Change photo'}<input className="file-input" type="file" accept="image/png,image/jpeg,image/webp" onChange={changePhoto} disabled={busy} /></label>{avatarUrl && <button className="secondary-button" type="button" onClick={removePhoto} disabled={busy}>Remove photo</button>}</div></div></div>
    <div className="profile-summary"><div><span>Email address</span><strong>{email || 'Not added'}</strong></div><div><span>Phone number</span><strong>{mobile || 'Not added'}</strong></div></div>
    <form className="profile-form" onSubmit={saveProfile}><label>Full name<input value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required /></label><label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label><label>Phone number<input type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="Add a phone number" maxLength={20} /></label><label>About<textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} maxLength={250} placeholder="A few words about you" /></label><div className="form-footer">{message && <span className="success-text" role="status">{message}</span>}{error && <span className="error-text" role="alert">{error}</span>}<button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div></form>
    <div className="password-section"><div><strong>Password</strong><p>Update your account password.</p></div><button type="button" className="secondary-button" onClick={() => { setPasswordError(''); setPasswordOpen(true); }}>Change password</button></div>
    {passwordOpen && <div className="modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setPasswordOpen(false); }}><section className="password-modal" role="dialog" aria-modal="true" aria-labelledby="password-title"><div className="modal-heading"><div><p className="eyebrow">SECURITY</p><h2 id="password-title">Change password</h2></div><button className="modal-close" type="button" onClick={() => setPasswordOpen(false)}>Close</button></div><form className="profile-form" onSubmit={updatePassword}><label>Current password<input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" required /></label><label>New password<input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required /></label><label>Confirm new password<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={8} maxLength={128} required /></label>{passwordError && <span className="error-text" role="alert">{passwordError}</span>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setPasswordOpen(false)}>Cancel</button><button className="primary-button" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Update password'}</button></div></form></section></div>}
  </section></div>;
}
export default Profile;
