import { BellRing, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const FEATURES = [
  [Search, 'Report in minutes', 'Describe what you lost or found, add a photo, date and place.'],
  [Sparkles, 'Automatic matching', 'Names, colours, brands, places and dates are compared for you, with a confidence score.'],
  [ShieldCheck, 'Verified claims', 'An administrator checks proof of ownership before contact details are shared.'],
  [BellRing, 'Stay informed', 'Get notified about matches and claim decisions.'],
];

export default function Home() {
  const { user } = useAuth();
  return (
    <div className="landing">
      <header>
        <span className="brand"><Search size={22} /> FindBack</span>
        <div className="actions">
          {user ? <Link className="btn" to="/dashboard">Open dashboard</Link> : (
            <>
              <Link className="btn ghost" to="/login">Log in</Link>
              <Link className="btn" to="/register">Sign up</Link>
            </>
          )}
        </div>
      </header>
      <section className="hero">
        <h1>Lost something? <span>Let's get it back.</span></h1>
        <p>A smart lost and found system that connects people who lost belongings with the people who found them.</p>
        <div className="actions center">
          <Link className="btn large" to="/report/lost">I lost an item</Link>
          <Link className="btn large accent" to="/report/found">I found an item</Link>
        </div>
      </section>
      <section className="features">
        {FEATURES.map(([Icon, title, textValue]) => (
          <article className="card pad" key={title}>
            <span className="feature-icon"><Icon size={22} /></span>
            <h3>{title}</h3>
            <p className="muted">{textValue}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
