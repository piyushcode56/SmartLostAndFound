import { useState } from 'react';
import MatchCard from '../../components/common/MatchCard.jsx';
import { Empty, Loader, PageHeader, Pagination } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { api, queryString } from '../../services/api.js';

export default function AdminMatches() {
  const { run } = useAuth();
  const [filters, setFilters] = useState({ level: '', page: 1 });
  const [busy, setBusy] = useState(false);
  const state = useFetch(`/admin/matches${queryString(filters)}`);

  const act = async (action) => {
    setBusy(true);
    if (await run(action)) state.reload();
    setBusy(false);
  };
  const setStatus = (match, status) => act(() => api.put(`/admin/matches/${match.id}`, { status }));

  return (
    <>
      <PageHeader title="Matching records" subtitle="Dismissed matches are hidden from users.">
        <select value={filters.level} onChange={(e) => setFilters({ level: e.target.value, page: 1 })}>
          <option value="">All confidence levels</option>
          {['High', 'Medium', 'Low'].map((l) => <option key={l}>{l}</option>)}
        </select>
        <button className="btn" disabled={busy} onClick={() => act(() => api.post('/admin/matches/rescan'))}>{busy ? 'Working...' : 'Re-run matching'}</button>
      </PageHeader>
      <Loader state={state}>
        {(data) => (
          <>
            {!data.items.length && <Empty text="No matches recorded." />}
            {data.items.map((match) => (
              <MatchCard key={match.id} match={match}>
                {match.status !== 'confirmed' && <button className="btn small" onClick={() => setStatus(match, 'confirmed')}>Confirm</button>}
                {match.status !== 'dismissed' && <button className="btn ghost small" onClick={() => setStatus(match, 'dismissed')}>Dismiss</button>}
                {match.status !== 'suggested' && <button className="btn ghost small" onClick={() => setStatus(match, 'suggested')}>Reset</button>}
              </MatchCard>
            ))}
            <Pagination data={data} onPage={(page) => setFilters({ ...filters, page })} />
          </>
        )}
      </Loader>
    </>
  );
}
