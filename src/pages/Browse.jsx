// Search and filter published reports. The filters live in the URL so they can be shared and bookmarked.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ItemCard from '../components/common/ItemCard.jsx';
import { Empty, Field, Loader, PageHeader, Pagination, Tabs } from '../components/common/ui.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { queryString } from '../services/api.js';

const KEYS = ['q', 'category', 'color', 'brand', 'location', 'from', 'to', 'sort', 'status'];

export default function Browse() {
  const [params, setParams] = useSearchParams();
  const type = params.get('type') === 'lost' ? 'lost' : 'found';
  const filters = Object.fromEntries(KEYS.map((key) => [key, params.get(key) || '']));
  const [form, setForm] = useState(filters);
  const categories = useFetch('/categories');
  const state = useFetch(`/items/${type}${queryString({ ...filters, page: params.get('page') })}`);

  // Keep the form in step with the URL (for example after searching from the top bar)
  useEffect(() => setForm(filters), [params]);

  const apply = (values) => setParams(queryString({ type, ...values }));
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <>
      <PageHeader title="Browse items" subtitle="Search published lost and found reports.">
        <Tabs options={[['found', 'Found items'], ['lost', 'Lost items']]} value={type} onChange={(t) => apply({ ...form, type: t })} />
      </PageHeader>
      <form className="card pad filters" onSubmit={(e) => { e.preventDefault(); apply(form); }}>
        <Field label="Keywords"><input {...bind('q')} placeholder="name, description, place..." /></Field>
        <Field label="Category">
          <select {...bind('category')}>
            <option value="">All</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Color"><input {...bind('color')} /></Field>
        <Field label="Brand"><input {...bind('brand')} /></Field>
        <Field label="Location"><input {...bind('location')} /></Field>
        <Field label="From date"><input type="date" {...bind('from')} /></Field>
        <Field label="To date"><input type="date" {...bind('to')} /></Field>
        <Field label="Status">
          <select {...bind('status')}><option value="">Open</option><option value="returned">Returned</option></select>
        </Field>
        <Field label="Sort">
          <select {...bind('sort')}><option value="">Newest first</option><option value="oldest">Oldest first</option></select>
        </Field>
        <div className="actions">
          <button className="btn">Search</button>
          <button type="button" className="btn ghost" onClick={() => apply({})}>Clear</button>
        </div>
      </form>
      <Loader state={state}>
        {(data) => (
          <>
            {data.items.length
              ? <div className="grid">{data.items.map((item) => <ItemCard key={item.id} item={item} type={type} />)}</div>
              : <Empty text="No items match your search." />}
            <Pagination data={data} onPage={(page) => apply({ ...filters, page })} />
          </>
        )}
      </Loader>
    </>
  );
}
