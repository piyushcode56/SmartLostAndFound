import { Calendar, ImageOff, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageUrl } from '../../services/api.js';
import { Badge, formatDate } from './ui.jsx';

export const Photo = ({ name, alt }) => (
  name ? <img className="photo" src={imageUrl(name)} alt={alt} loading="lazy" /> : <div className="photo placeholder"><ImageOff size={24} /></div>
);

export default function ItemCard({ item, type, showStatus, children }) {
  return (
    <article className="card item-card">
      <Link to={`/items/${type}/${item.id}`}>
        <Photo name={item.image} alt={item.name} />
        <div className="item-body">
          <div className="row between">
            <Badge value={type} />
            {showStatus && <Badge value={item.status} />}
          </div>
          <h3>{item.name}</h3>
          <p><MapPin size={14} /> {item.location}</p>
          <p><Calendar size={14} /> {formatDate(item.event_date)}{item.category ? ` · ${item.category}` : ''}</p>
        </div>
      </Link>
      {children}
    </article>
  );
}
