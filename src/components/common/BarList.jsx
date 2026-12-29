// A simple horizontal bar chart: one colour, every bar labelled with its value.
export default function BarList({ title, data }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <section className="card pad">
      <h2>{title}</h2>
      {!data.length && <p className="muted">No data yet.</p>}
      {data.map((d) => (
        <div className="bar-row" key={d.label} title={`${d.label}: ${d.value}`}>
          <span>{d.label}</span>
          <div className="bar-track"><div className="bar" style={{ width: `${(d.value / max) * 100}%` }} /></div>
          <b>{d.value}</b>
        </div>
      ))}
    </section>
  );
}
