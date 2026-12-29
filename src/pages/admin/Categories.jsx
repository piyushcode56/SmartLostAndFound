import { useState } from 'react';
import { Loader, PageHeader } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { api } from '../../services/api.js';

export default function Categories() {
  const { run } = useAuth();
  const [name, setName] = useState('');
  const state = useFetch('/categories');
  const act = async (action, success) => {
    const ok = await run(action, success);
    if (ok) state.reload();
    return ok;
  };

  const add = async (e) => {
    e.preventDefault();
    if (await act(() => api.post('/admin/categories', { name }), 'Category added')) setName('');
  };

  const rename = (category) => {
    const next = window.prompt('New category name', category.name);
    if (next && next !== category.name) act(() => api.put(`/admin/categories/${category.id}`, { name: next }));
  };

  return (
    <>
      <PageHeader title="Categories" subtitle="Used by reports, search filters and matching." />
      <form className="toolbar" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category" required minLength="2" maxLength="60" />
        <button className="btn">Add</button>
      </form>
      <Loader state={state}>
        {(list) => (
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Actions</th></tr></thead>
              <tbody>
                {list.map((category) => (
                  <tr key={category.id}>
                    <td>{category.name}</td>
                    <td>
                      <div className="actions">
                        <button className="btn ghost small" onClick={() => rename(category)}>Rename</button>
                        <button className="btn danger small" onClick={() => window.confirm(`Delete "${category.name}"?`) && act(() => api.delete(`/admin/categories/${category.id}`))}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Loader>
    </>
  );
}
