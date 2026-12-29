import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty, Loader, PageHeader, Pagination } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { api } from '../services/api.js';

export default function Notifications() {
  const { run } = useAuth();
  const [page, setPage] = useState(1);
  const state = useFetch(`/notifications?page=${page}`);
  const navigate = useNavigate();

  const change = async (action) => {
    if (await run(action, '')) {
      state.reload();
      window.dispatchEvent(new Event('notifications-changed'));
    }
  };

  const open = async (item) => {
    if (!item.is_read) await change(() => api.put(`/notifications/${item.id}/read`));
    if (item.link) navigate(item.link);
  };

  return (
    <>
      <PageHeader title="Notifications" subtitle={state.data ? `${state.data.unread} unread` : ''}>
        <button className="btn ghost" disabled={!state.data?.unread} onClick={() => change(() => api.put('/notifications/read-all'))}>Mark all as read</button>
      </PageHeader>
      <Loader state={state}>
        {(data) => (
          <>
            {!data.items.length && <Empty text="Nothing here yet." />}
            {data.items.map((item) => (
              <div className={`card note${item.is_read ? '' : ' unread'}`} key={item.id}>
                <button className="note-body" onClick={() => open(item)}>
                  <strong>{item.title}</strong>
                  <span>{item.message}</span>
                  <small>{new Date(item.created_at).toLocaleString()}</small>
                </button>
                <button className="icon-btn" aria-label="Delete" onClick={() => change(() => api.delete(`/notifications/${item.id}`))}><Trash2 size={16} /></button>
              </div>
            ))}
            <Pagination data={data} onPage={setPage} />
          </>
        )}
      </Loader>
    </>
  );
}
