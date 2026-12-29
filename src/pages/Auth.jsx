// Login and registration.
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import PasswordInput from '../components/common/PasswordInput.jsx';
import { Field } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Auth({ mode }) {
  const { signIn, run, notify } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const register = mode === 'register';
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    if (register && form.password !== form.confirm) return notify('Passwords do not match', 'error');
    setBusy(true);
    // On success the router sends the user onwards (see App.jsx)
    if (!(await run(() => signIn(mode, form), register ? 'Welcome to FindBack!' : ''))) setBusy(false);
  };

  return (
    <div className="auth">
      <form className="card pad" onSubmit={submit} key={mode}>
        <Link to="/" className="brand dark"><Search size={22} /> FindBack</Link>
        <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
        {register && <Field label="Full name"><input {...bind('name')} required minLength="2" maxLength="100" autoComplete="name" /></Field>}
        <Field label="Email"><input type="email" {...bind('email')} required autoComplete="email" /></Field>
        {register && <Field label="Phone (optional)"><input type="tel" {...bind('phone')} maxLength="20" autoComplete="tel" /></Field>}
        <Field label="Password">
          <PasswordInput {...bind('password')} required minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} />
        </Field>
        {register && (
          <Field label="Confirm password">
            <PasswordInput {...bind('confirm')} required autoComplete="new-password" />
          </Field>
        )}
        {register && form.confirm && form.confirm !== form.password && <p className="error-text">Passwords do not match</p>}
        <button className="btn block" disabled={busy}>{busy ? 'Please wait...' : register ? 'Sign up' : 'Log in'}</button>
        <p className="muted center-text">
          {register ? <>Have an account? <Link to="/login">Log in</Link></> : <>New here? <Link to="/register">Create an account</Link></>}
        </p>
      </form>
    </div>
  );
}
