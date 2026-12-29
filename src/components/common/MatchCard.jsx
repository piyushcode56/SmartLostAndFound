import { ArrowLeftRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Photo } from './ItemCard.jsx';
import { Badge, formatDate } from './ui.jsx';

function Side({ type, match }) {
  return (
    <Link className="match-side" to={`/items/${type}/${match[`${type}_id`]}`}>
      <Photo name={match[`${type}_image`]} alt={match[`${type}_name`]} />
      <div>
        <Badge value={type} />
        <strong>{match[`${type}_name`]}</strong>
        <small>{match[`${type}_location`]} · {formatDate(match[`${type}_date`])}</small>
      </div>
    </Link>
  );
}

export default function MatchCard({ match, children }) {
  return (
    <article className="card match-card">
      <div className="row between wrap">
        <div className="score">
          <strong>{match.score}%</strong>
          <Badge value={`${match.level}`} />
          <span className="muted">confidence</span>
        </div>
        {match.status !== 'suggested' && <Badge value={match.status} />}
      </div>
      <div className="meter"><span style={{ width: `${match.score}%` }} /></div>
      <div className="match-sides">
        <Side type="lost" match={match} />
        <ArrowLeftRight className="muted" />
        <Side type="found" match={match} />
      </div>
      <div className="chips">
        {Object.entries(match.details).map(([field, value]) => <span key={field} className="chip">{field} <b>{value}%</b></span>)}
      </div>
      {children && <div className="actions end">{children}</div>}
    </article>
  );
}
