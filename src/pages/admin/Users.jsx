import { useState } from 'react';
import { Badge, formatDate, Loader, PageHeader, Pagination } from '../../components/common/ui.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { api, queryString } from '../../services/api.js';

export default function Users() {
  const { user, run } = useAuth();
  const [filters, setFilters] = useState({ q: '', page: 1 });
  const state = useFetch(`/admin/users${queryString(filters)}`);
  const act = async (action) => {
    if (await run(action)) state.reload();
  };

  // Same rules as the server: see manageableUser() in adminController.js
  const canManage = (target) => target.id !== user.id && target.role !== 'superadmin' && (target.role !== 'admin' || user.role === 'superadmin');

  return (
    <>
      <PageHeader title="Users" subtitle="Block or remove accounts. The super admin can also change roles.">
        <input placeholder="Search name or email..." value={filters.q} onChange={(e) => setFilters({ q: e.target.value, page: 1 })} />
      </PageHeader>
      <Loader state={state}>
        {(data) => (
          <>
            <div className="card table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.name}</td>
                      <td>{row.email}</td>
                      <td>
                        {user.role === 'superadmin' && canManage(row) ? (
                          <select value={row.role} onChange={(e) => act(() => api.put(`/admin/users/${row.id}`, { role: e.target.value }))}>
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                        ) : row.role}
                      </td>
                      <td><Badge value={row.status} /></td>
                      <td>{formatDate(row.created_at)}</td>
                      <td>
                        {canManage(row) && (
                          <div className="actions">
                            <button className="btn ghost small" onClick={() => act(() => api.put(`/admin/users/${row.id}`, { status: row.status === 'active' ? 'blocked' : 'active' }))}>
                              {row.status === 'active' ? 'Block' : 'Unblock'}
                            </button>
                            <button className="btn danger small" onClick={() => window.confirm(`Delete ${row.name} and all their reports?`) && act(() => api.delete(`/admin/users/${row.id}`))}>
                              Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination data={data} onPage={(page) => setFilters({ ...filters, page })} />
          </>
        )}
      </Loader>
    </>
  );
}
