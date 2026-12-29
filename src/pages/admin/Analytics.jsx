import { Link } from 'react-router-dom';
import BarList from '../../components/common/BarList.jsx';
import { Loader, PageHeader } from '../../components/common/ui.jsx';
import { useFetch } from '../../hooks/useFetch.js';

const TILES = [
  ['users', 'Users', '/admin/users'],
  ['lost', 'Lost reports', '/admin/reports'],
  ['found', 'Found reports', '/admin/reports?type=found'],
  ['pendingReports', 'Reports to review', '/admin/reports'],
  ['pendingClaims', 'Claims to review', '/admin/claims'],
  ['matches', 'Matches', '/admin/matches'],
  ['returned', 'Items returned', '/admin/returns'],
];

export default function Analytics() {
  const state = useFetch('/admin/stats');
  return (
    <>
      <PageHeader title="Analytics" subtitle="How the system is being used." />
      <Loader state={state}>
        {({ totals, byCategory, byMonth, claimStatus, matchLevels }) => (
          <>
            <div className="stats">
              {TILES.map(([key, label, to]) => (
                <Link className="card stat" key={key} to={to}><div><strong>{totals[key]}</strong><span>{label}</span></div></Link>
              ))}
              <div className="card stat">
                <div><strong>{totals.lost ? Math.round((totals.returned / totals.lost) * 100) : 0}%</strong><span>Returns per lost report</span></div>
              </div>
            </div>
            <div className="two">
              <BarList title="Reports by category" data={byCategory} />
              <BarList title="Reports by month" data={byMonth} />
              <BarList title="Claims by status" data={claimStatus} />
              <BarList title="Matches by confidence" data={matchLevels} />
            </div>
          </>
        )}
      </Loader>
    </>
  );
}
