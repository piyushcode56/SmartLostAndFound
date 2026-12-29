import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Photo } from '../components/common/ItemCard.jsx';
import { Badge, Field, formatDate, Loader, Modal, PageHeader } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { api } from '../services/api.js';

export default function ItemDetail() {
  const { type, id } = useParams();
  const state = useFetch(`/items/${type}/${id}`);
  const { run } = useAuth();
  const navigate = useNavigate();
  const [claiming, setClaiming] = useState(false);

  const remove = async () => {
    if (!window.confirm('Delete this report permanently?')) return;
    if (await run(() => api.delete(`/items/${type}/${id}`))) navigate(`/my-reports?type=${type}`);
  };

  return (
    <Loader state={state}>
      {(item) => {
        const canEdit = item.owner && item.status !== 'returned' && !item.claimed;
        const canClaim = type === 'found' && !item.owner && item.status === 'approved' && !item.claimed && item.myClaim?.status !== 'pending';
        const rows = [
          ['Category', item.category], ['Brand', item.brand], ['Color', item.color], ['Location', item.location],
          [type === 'lost' ? 'Date lost' : 'Date found', formatDate(item.event_date)], ['Reported by', item.reporter],
          ['Private detail', item.secret_detail],
        ];
        return (
          <>
            <PageHeader title={item.name} subtitle={`${type === 'lost' ? 'Lost' : 'Found'} item report #${item.id}`}>
              {canEdit && <Link className="btn ghost" to={`/reports/${type}/${item.id}/edit`}>Edit</Link>}
              {canEdit && <button className="btn danger" onClick={remove}>Delete</button>}
              {canClaim && <button className="btn accent" onClick={() => setClaiming(true)}>This is mine - claim it</button>}
            </PageHeader>
            <div className="detail">
              <div className="card"><Photo name={item.image} alt={item.name} /></div>
              <div className="card pad">
                <div className="row"><Badge value={type} /><Badge value={item.status} /></div>
                {item.myClaim && <p className="notice">Your claim is <b>{item.myClaim.status}</b>. See <Link to="/claims">Claims</Link>.</p>}
                {item.claimed && item.status !== 'returned' && <p className="notice">An ownership claim for this item has been approved.</p>}
                {item.admin_note && <p className="notice">Administrator note: {item.admin_note}</p>}
                <p>{item.description}</p>
                <dl>
                  {rows.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
              </div>
            </div>
            {item.history.length > 0 && (
              <section className="card pad">
                <h2>Status tracking</h2>
                <ol className="timeline">
                  {item.history.map((step, index) => (
                    <li key={index}><Badge value={step.status} /> <span>{step.note}</span> <small>{new Date(step.created_at).toLocaleString()}</small></li>
                  ))}
                </ol>
              </section>
            )}
            {claiming && <ClaimForm item={item} onClose={() => setClaiming(false)} onDone={state.reload} />}
          </>
        );
      }}
    </Loader>
  );
}

function ClaimForm({ item, onClose, onDone }) {
  const { run } = useAuth();
  const lostReports = useFetch('/items/lost/mine?limit=50');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const data = new FormData(e.target);
    data.append('found_id', item.id);
    setBusy(true);
    if (await run(() => api.post('/claims', data), 'Claim submitted for verification')) {
      onDone();
      onClose();
    } else setBusy(false);
  };

  return (
    <Modal title={`Claim "${item.name}"`} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="How can you prove it is yours? *">
          <textarea name="proof" rows="4" required minLength="20" maxLength="2000" placeholder="Unique marks, contents, serial number, where you bought it..." />
        </Field>
        <Field label="Your matching lost report">
          <select name="lost_id">
            <option value="">None</option>
            {lostReports.data?.items.filter((r) => r.status !== 'returned').map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
        <Field label="Proof photo, e.g. receipt (private)">
          <input type="file" name="proof_image" accept="image/jpeg,image/png,image/webp" />
        </Field>
        <div className="actions end">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>Submit claim</button>
        </div>
      </form>
    </Modal>
  );
}
