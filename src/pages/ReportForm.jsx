// New report (/report/lost) and edit report (/reports/lost/5/edit).
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Photo } from '../components/common/ItemCard.jsx';
import { Field, Loader, PageHeader } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { api } from '../services/api.js';

const EMPTY = { name: '', category_id: '', brand: '', color: '', description: '', location: '', event_date: '', secret_detail: '' };

export default function ReportForm() {
  const { type, id } = useParams();
  const categories = useFetch('/categories');
  const existing = useFetch(id ? `/items/${type}/${id}` : '/categories');

  if (!['lost', 'found'].includes(type)) return <div className="alert">Page not found</div>;
  return (
    <Loader state={categories}>
      {(list) => (id
        ? <Loader state={existing}>{(item) => <Form key={`${type}${id}`} type={type} id={id} item={item} categories={list} />}</Loader>
        : <Form key={type} type={type} categories={list} />)}
    </Loader>
  );
}

function Form({ type, id, item, categories }) {
  const { notify } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((key) => [key, item?.[key] ?? ''])));
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const lost = type === 'lost';
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  useEffect(() => {
    if (!image) return setPreview(null);
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const chooseImage = (e) => {
    const file = e.target.files[0];
    if (file && file.size > 3 * 1024 * 1024) {
      e.target.value = '';
      return notify('Image must be 3 MB or smaller', 'error');
    }
    setImage(file || null);
  };

  const send = async (force) => {
    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (image) data.append('image', image);
    if (force) data.append('force', 'true');
    const saved = id ? await api.put(`/items/${type}/${id}`, data) : await api.post(`/items/${type}`, data);
    notify('Report saved. It will be published after an administrator approves it.');
    navigate(`/items/${type}/${saved.id}`);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      try {
        await send(false);
      } catch (err) {
        if (err.status !== 409 || !err.data.duplicateId) throw err;
        if (!window.confirm(`${err.message}\n\nSubmit this report anyway?`)) return setBusy(false);
        await send(true);
      }
    } catch (err) {
      notify(err.message, 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={`${id ? 'Edit' : 'Report'} ${lost ? 'lost' : 'found'} item`}
        subtitle="The more detail you give, the better the matching works."
      />
      <form className="card pad form-grid" onSubmit={submit}>
        <Field label="Item name *"><input {...bind('name')} required minLength="2" maxLength="120" placeholder="e.g. Black Samsung phone" /></Field>
        <Field label="Category *">
          <select {...bind('category_id')} required>
            <option value="">Choose...</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Brand"><input {...bind('brand')} maxLength="60" /></Field>
        <Field label="Color"><input {...bind('color')} maxLength="60" /></Field>
        <Field label={`Where was it ${lost ? 'lost' : 'found'}? *`}><input {...bind('location')} required minLength="2" maxLength="190" placeholder="Building, street, city" /></Field>
        <Field label={`Date ${lost ? 'lost' : 'found'} *`}><input type="date" {...bind('event_date')} required max={new Date().toLocaleDateString('en-CA')} /></Field>
        <Field label="Description *" wide><textarea rows="4" {...bind('description')} required minLength="10" maxLength="2000" placeholder="Size, marks, what was inside..." /></Field>
        <Field label="Private identifying detail (seen only by you and administrators)" wide>
          <input {...bind('secret_detail')} maxLength="500" placeholder={lost ? 'e.g. serial number or a scratch nobody knows about' : 'Keep one detail out of the public description to test claimants'} />
        </Field>
        <Field label="Photograph (JPG, PNG or WEBP, up to 3 MB)" wide>
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} />
        </Field>
        <div className="wide preview">
          {preview ? <img className="photo" src={preview} alt="Preview" /> : item?.image && <Photo name={item.image} alt={item.name} />}
        </div>
        <div className="wide actions end">
          <button type="button" className="btn ghost" onClick={() => navigate(-1)}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Saving...' : 'Submit report'}</button>
        </div>
      </form>
    </>
  );
}
