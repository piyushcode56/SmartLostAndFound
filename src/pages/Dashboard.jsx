import { FileSearch, PackageCheck, PackageSearch, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import ItemCard from '../components/common/ItemCard.jsx';
import { Empty, Loader, PageHeader } from '../components/common/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';

const STATS = [
  ['lost', 'My lost reports', FileSearch, '/my-reports'],
  ['found', 'My found reports', PackageSearch, '/my-reports?type=found'],
  ['matches', 'Possible matches', Sparkles, '/matches'],
  ['claims', 'My claims', ShieldCheck, '/claims'],
  ['returned', 'Items returned', PackageCheck, '/claims'],
];

export default function Dashboard() {
  const { user } = useAuth();
  const state = useFetch('/dashboard');
  return (
    <>
      <PageHeader title={`Hello, ${user.name.split(' ')[0]}`} subtitle="Here is what is happening with your reports.">
        <Link className="btn" to="/report/lost">Report lost</Link>
        <Link className="btn accent" to="/report/found">Report found</Link>
      </PageHeader>
      <Loader state={state}>
        {({ counts, recent }) => (
          <>
            <div className="stats">
              {STATS.map(([key, label, Icon, to]) => (
                <Link className="card stat" key={key} to={to}>
                  <span className="feature-icon"><Icon size={20} /></span>
                  <div><strong>{counts[key]}</strong><span>{label}</span></div>
                </Link>
              ))}
            </div>
            <h2>Recently published</h2>
            {recent.length
              ? <div className="grid">{recent.map((item) => <ItemCard key={`${item.type}-${item.id}`} item={item} type={item.type} />)}</div>
              : <Empty text="No published reports yet." />}
          </>
        )}
      </Loader>
    </>
  );
}
