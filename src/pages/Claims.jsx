import { Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Photo } from '../components/common/ItemCard.jsx';
import { Badge, Empty, formatDate, Loader, NoteModal, PageHeader, Tabs } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { api } from '../services/api.js';

export async function openProof(claimId, run) {
  await run(async () => {
    const blob = await api.get(`/claims/${claimId}/proof`);
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noreferrer' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
}

export default function Claims() {
  const { run } = useAuth();
  const [tab, setTab] = useState('made');
  const [returning, setReturning] = useState(null);
  const state = useFetch('/claims');

  const withdraw = async (claim) => {
    if (window.confirm('Withdraw this claim?') && (await run(() => api.delete(`/claims/${claim.id}`)))) state.reload();
  };

  return (
    <>
      <PageHeader title="Claims" subtitle="Follow ownership claims from submission to handover.">
        <Tabs options={[['made', 'My claims'], ['received', 'On items I found']]} value={tab} onChange={setTab} />
      </PageHeader>
      <Loader state={state}>
        {(data) => (data[tab].length ? data[tab].map((claim) => (
          <article className="card pad claim" key={claim.id}>
            <Photo name={claim.image} alt={claim.item} />
            <div>
              <div className="row between wrap">
                <h3><Link to={`/items/found/${claim.found_id}`}>{claim.item}</Link></h3>
                <Badge value={claim.status} />
              </div>
              <p className="muted">Submitted {formatDate(claim.created_at)}</p>
              {claim.proof && <p>{claim.proof}</p>}
              {claim.admin_note && <p className="notice">{claim.admin_note}</p>}
              {claim.contact_name && (
                <p className="contact">
                  <b>{tab === 'made' ? 'Finder' : 'Owner'}: {claim.contact_name}</b>
                  <a href={`mailto:${claim.contact_email}`}><Mail size={14} /> {claim.contact_email}</a>
                  {claim.contact_phone && <a href={`tel:${claim.contact_phone}`}><Phone size={14} /> {claim.contact_phone}</a>}
                </p>
              )}
              <div className="actions">
                {claim.proof_image && <button className="btn ghost small" onClick={() => openProof(claim.id, run)}>View proof photo</button>}
                {tab === 'made' && claim.status === 'pending' && <button className="btn danger small" onClick={() => withdraw(claim)}>Withdraw</button>}
                {tab === 'received' && claim.status === 'approved' && <button className="btn small" onClick={() => setReturning(claim)}>Mark as returned</button>}
              </div>
            </div>
          </article>
        )) : <Empty text={tab === 'made' ? 'You have not claimed any item.' : 'No claims on items you found.'} />)}
      </Loader>
      {returning && (
        <NoteModal
          title={`Confirm handover of "${returning.item}"`}
          confirmLabel="Item returned"
          onClose={() => setReturning(null)}
          onSubmit={async (note) => {
            const ok = await run(() => api.put(`/claims/${returning.id}/return`, { note }));
            if (ok) state.reload();
            return ok;
          }}
        />
      )}
    </>
  );
}
