import { Link, useSearchParams } from 'react-router-dom';
import ItemCard from '../components/common/ItemCard.jsx';
import { Empty, Loader, PageHeader, Pagination, Tabs } from '../components/common/ui.jsx';
import { useFetch } from '../hooks/useFetch.js';

export default function MyReports() {
  const [params, setParams] = useSearchParams();
  const type = params.get('type') === 'found' ? 'found' : 'lost';
  const page = Number(params.get('page')) || 1;
  const state = useFetch(`/items/${type}/mine?page=${page}`);

  return (
    <>
      <PageHeader title="My reports" subtitle="Track the status of everything you reported.">
        <Tabs options={[['lost', 'Lost'], ['found', 'Found']]} value={type} onChange={(t) => setParams({ type: t })} />
      </PageHeader>
      <Loader state={state}>
        {(data) => (
          <>
            {data.items.length ? (
              <div className="grid">
                {data.items.map((item) => (
                  <ItemCard key={item.id} item={item} type={type} showStatus>
                    {item.admin_note && <p className="notice small-text">{item.admin_note}</p>}
                  </ItemCard>
                ))}
              </div>
            ) : (
              <>
                <Empty text={`You have no ${type} reports yet.`} />
                <div className="actions center"><Link className="btn" to={`/report/${type}`}>Report {type} item</Link></div>
              </>
            )}
            <Pagination data={data} onPage={(next) => setParams({ type, page: next })} />
          </>
        )}
      </Loader>
    </>
  );
}
