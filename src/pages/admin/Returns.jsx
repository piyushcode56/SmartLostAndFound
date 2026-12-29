import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Empty, formatDate, Loader, PageHeader, Pagination } from '../../components/common/ui.jsx';
import { useFetch } from '../../hooks/useFetch.js';

export default function Returns() {
  const [page, setPage] = useState(1);
  const state = useFetch(`/admin/returns?page=${page}`);
  return (
    <>
      <PageHeader title="Returned items" subtitle="Completed handovers." />
      <Loader state={state}>
        {(data) => (data.items.length ? (
          <>
            <div className="card table-wrap">
              <table>
                <thead><tr><th>Item</th><th>Owner</th><th>Finder</th><th>Confirmed by</th><th>Date</th><th>Note</th></tr></thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id}>
                      <td><Link to={`/items/found/${row.found_id}`}>{row.item}</Link></td>
                      <td>{row.owner}</td>
                      <td>{row.finder}</td>
                      <td>{row.handled_by}</td>
                      <td>{formatDate(row.returned_at)}</td>
                      <td>{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination data={data} onPage={setPage} />
          </>
        ) : <Empty text="No items have been returned yet." />)}
      </Loader>
    </>
  );
}
