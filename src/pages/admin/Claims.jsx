// Verify ownership: compare the claimant's proof with what the finder recorded.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Empty, formatDate, Loader, NoteModal, PageHeader, Pagination } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { api, queryString } from '../../services/api.js';
import { openProof } from '../Claims.jsx';

export default function AdminClaims() {
  const { run } = useAuth();
  const [filters, setFilters] = useState({ status: 'pending', page: 1 });
  const [action, setAction] = useState(null);
  const state = useFetch(`/admin/claims${queryString(filters)}`);

  return (
    <>
      <PageHeader title="Claim requests" subtitle="Approve only when the proof fits the found item.">
        <select value={filters.status} onChange={(e) => setFilters({ status: e.target.value, page: 1 })}>
          <option value="">All statuses</option>
          {['pending', 'approved', 'rejected', 'returned'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </PageHeader>
      <Loader state={state}>
        {(data) => (
          <>
            {!data.items.length && <Empty text="No claims here." />}
            {data.items.map((claim) => (
              <article className="card pad" key={claim.id}>
                <div className="row between wrap">
                  <h3><Link to={`/items/found/${claim.found_id}`}>{claim.item}</Link> claimed by {claim.claimant}</h3>
                  <div className="row">
                    {claim.score != null && <span className="chip">match <b>{claim.score}%</b></span>}
                    <Badge value={claim.status} />
                  </div>
                </div>
                <p className="muted">{claim.claimant_email} · {formatDate(claim.created_at)}</p>
                <div className="two compare">
                  <div>
                    <h4>Claimant says</h4>
                    <p>{claim.proof}</p>
                    {claim.lost_name
                      ? <p><b>Lost report:</b> {claim.lost_name}, {claim.lost_location}, {formatDate(claim.lost_date)}. {claim.lost_description}</p>
                      : <p className="muted">No lost report attached.</p>}
                    {claim.lost_secret && <p><b>Their private detail:</b> {claim.lost_secret}</p>}
                  </div>
                  <div>
                    <h4>Finder recorded</h4>
                    <p>{claim.item_description}</p>
                    <p>{claim.found_location}, {formatDate(claim.found_date)}</p>
                    <p><b>Private detail:</b> {claim.secret_detail || <span className="muted">none</span>}</p>
                  </div>
                </div>
                {claim.admin_note && <p className="notice">{claim.admin_note}</p>}
                <div className="actions">
                  {claim.proof_image && <button className="btn ghost small" onClick={() => openProof(claim.id, run)}>View proof photo</button>}
                  {claim.status === 'pending' && <button className="btn small" onClick={() => setAction({ claim, type: 'approve' })}>Approve</button>}
                  {['pending', 'approved'].includes(claim.status) && <button className="btn danger small" onClick={() => setAction({ claim, type: 'reject' })}>Reject</button>}
                  {claim.status === 'approved' && <button className="btn accent small" onClick={() => setAction({ claim, type: 'return' })}>Mark as returned</button>}
                </div>
              </article>
            ))}
            <Pagination data={data} onPage={(page) => setFilters({ ...filters, page })} />
          </>
        )}
      </Loader>
      {action && (
        <NoteModal
          title={`${{ approve: 'Approve claim for', reject: 'Reject claim for', return: 'Confirm return of' }[action.type]} "${action.claim.item}"`}
          required={action.type === 'reject'}
          danger={action.type === 'reject'}
          onClose={() => setAction(null)}
          onSubmit={async (note) => {
            const ok = await run(() => (action.type === 'return'
              ? api.put(`/claims/${action.claim.id}/return`, { note })
              : api.put(`/admin/claims/${action.claim.id}`, { action: action.type, note })));
            if (ok) state.reload();
            return ok;
          }}
        />
      )}
    </>
  );
}
