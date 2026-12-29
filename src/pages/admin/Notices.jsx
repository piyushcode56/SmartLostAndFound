import { useState } from 'react';
import { Field, Loader, PageHeader, Pagination } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';

const EMPTY = { email: '', title: '', message: '' };

export default function Notices() {
  const { run } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const state = useFetch(`/admin/notifications?page=${page}`);
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  const send = async (e) => {
    e.preventDefault();
    if (await run(() => api.post('/admin/notifications', form))) {
      setForm(EMPTY);
      state.reload();
    }
  };

  return (
    <>
      <PageHeader title="Notifications" subtitle="Send a notice and review what was sent." />
      <form className="card pad" onSubmit={send}>
        <Field label="Recipient email (leave empty for all users)"><input type="email" {...bind('email')} /></Field>
        <Field label="Title"><input {...bind('title')} required minLength="3" maxLength="150" /></Field>
        <Field label="Message"><textarea rows="3" {...bind('message')} required minLength="3" maxLength="600" /></Field>
        <button className="btn">Send</button>
      </form>
      <Loader state={state}>
        {(data) => (
          <>
            <div className="card table-wrap">
              <table>
                <thead><tr><th>To</th><th>Title</th><th>Message</th><th>Read</th><th>Sent</th><th /></tr></thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.user}</td>
                      <td>{row.title}</td>
                      <td>{row.message}</td>
                      <td>{row.is_read ? 'Yes' : 'No'}</td>
                      <td>{new Date(row.created_at).toLocaleString()}</td>
                      <td><button className="btn danger small" onClick={async () => (await run(() => api.delete(`/admin/notifications/${row.id}`))) && state.reload()}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination data={data} onPage={setPage} />
          </>
        )}
      </Loader>
    </>
  );
}
