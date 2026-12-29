import { useState } from 'react';
import PasswordInput from '../components/common/PasswordInput.jsx';
import { Field, PageHeader } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api, setToken } from '../services/api.js';

export default function Profile() {
  const { user, setUser, run } = useAuth();
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const bind = (values, set, key) => ({ value: values[key], onChange: (e) => set({ ...values, [key]: e.target.value }) });

  const saveProfile = (e) => {
    e.preventDefault();
    run(async () => setUser(await api.put('/auth/profile', profile)), 'Profile saved');
  };

  const savePassword = async (e) => {
    e.preventDefault();
    const ok = await run(async () => setToken((await api.put('/auth/password', passwords)).token), 'Password changed');
    if (ok) setPasswords({ currentPassword: '', newPassword: '' });
  };

  return (
    <>
      <PageHeader title="My profile" subtitle={`${user.email} · ${user.role}`} />
      <div className="two">
        <form className="card pad" onSubmit={saveProfile}>
          <h2>Details</h2>
          <Field label="Full name"><input {...bind(profile, setProfile, 'name')} required minLength="2" maxLength="100" /></Field>
          <Field label="Phone"><input type="tel" {...bind(profile, setProfile, 'phone')} maxLength="20" /></Field>
          <button className="btn">Save changes</button>
        </form>
        <form className="card pad" onSubmit={savePassword}>
          <h2>Change password</h2>
          <Field label="Current password"><PasswordInput {...bind(passwords, setPasswords, 'currentPassword')} required autoComplete="current-password" /></Field>
          <Field label="New password"><PasswordInput {...bind(passwords, setPasswords, 'newPassword')} required minLength="8" autoComplete="new-password" /></Field>
          <button className="btn">Update password</button>
        </form>
      </div>
    </>
  );
}
