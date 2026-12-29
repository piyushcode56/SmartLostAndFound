// Approve, reject or delete lost and found reports.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Photo } from '../../components/common/ItemCard.jsx';
import { Badge, Empty, formatDate, Loader, NoteModal, PageHeader, Pagination, Tabs } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { api, queryString } from '../../services/api.js';

export default function Reports() {
  const { run } = useAuth();
  const [params] = useSearchParams();
  const [type, setType] = useState(params.get('type') === 'found' ? 'found' : 'lost');
  const [filters, setFilters] = useState({ status: 'pending', q: '', page: 1 });
  const [review, setReview] = useState(null);
  const state = useFetch(`/admin/reports/${type}${queryString(filters)}`);
  const set = (changes) => setFilters({ ...filters, page: 1, ...changes });

  const remove = async (item) => {
    if (window.confirm(`Delete "${item.name}" permanently?`) && (await run(() => api.delete(`/admin/reports/${type}/${item.id}`)))) state.reload();
  };

  return (
    <>
      <PageHeader title="Reports" subtitle="Only approved reports are public and matched.">
        <Tabs options={[['lost', 'Lost'], ['found', 'Found']]} value={type} onChange={(t) => { setType(t); set({}); }} />
      </PageHeader>
      <div className="toolbar">
        <input placeholder="Search..." value={filters.q} onChange={(e) => set({ q: e.target.value })} />
        <select value={filters.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">All statuses</option>
          {['pending', 'approved', 'rejected', 'returned'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <Loader state={state}>
        {(data) => (
          <>
            {!data.items.length && <Empty text="No reports here." />}
            {data.items.map((item) => (
              <article className="card pad claim" key={item.id}>
                <Photo name={item.image} alt={item.name} />
                <div>
                  <div className="row between wrap">
                    <h3><Link to={`/items/${type}/${item.id}`}>{item.name}</Link></h3>
                    <Badge value={item.status} />
                  </div>
                  <p className="muted">{item.category} · {item.location} · {formatDate(item.event_date)} · by {item.reporter}</p>
                  <p>{item.description}</p>
                  {item.duplicate_of && <p className="notice">Possible duplicate of <Link to={`/items/${type}/${item.duplicate_of}`}>report #{item.duplicate_of}</Link></p>}
                  <div className="actions">
                    {item.status !== 'returned' && item.status !== 'approved' && <button className="btn small" onClick={() => setReview({ item, action: 'approve' })}>Approve</button>}
                    {item.status !== 'returned' && item.status !== 'rejected' && <button className="btn ghost small" onClick={() => setReview({ item, action: 'reject' })}>Reject</button>}
                    {item.status !== 'returned' && <button className="btn danger small" onClick={() => remove(item)}>Delete</button>}
                  </div>
                </div>
              </article>
            ))}
            <Pagination data={data} onPage={(page) => setFilters({ ...filters, page })} />
          </>
        )}
      </Loader>
      {review && (
        <NoteModal
          title={`${review.action === 'approve' ? 'Approve' : 'Reject'} "${review.item.name}"`}
          required={review.action === 'reject'}
          danger={review.action === 'reject'}
          confirmLabel={review.action === 'approve' ? 'Approve' : 'Reject'}
          onClose={() => setReview(null)}
          onSubmit={async (note) => {
            const ok = await run(async () => {
              const result = await api.put(`/admin/reports/${type}/${review.item.id}`, { action: review.action, note });
              return { message: result.matches ? `${result.message} - ${result.matches} possible match(es)` : result.message };
            });
            if (ok) state.reload();
            return ok;
          }}
        />
      )}
    </>
  );
}
