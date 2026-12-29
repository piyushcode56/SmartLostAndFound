import { useState } from 'react';
import { Link } from 'react-router-dom';
import MatchCard from '../components/common/MatchCard.jsx';
import { Empty, Loader, PageHeader, Pagination } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';

export default function Matches() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const state = useFetch(`/matches?page=${page}`);
  return (
    <>
      <PageHeader title="Possible matches" subtitle="Found automatically by comparing approved lost and found reports." />
      <Loader state={state}>
        {(data) => (
          <>
            {!data.items.length && <Empty text="No matches yet. You will be notified when one appears." />}
            {data.items.map((match) => (
              <MatchCard key={match.id} match={match}>
                {match.lost_user === user.id && <Link className="btn accent" to={`/items/found/${match.found_id}`}>View and claim</Link>}
              </MatchCard>
            ))}
            <Pagination data={data} onPage={setPage} />
          </>
        )}
      </Loader>
    </>
  );
}
