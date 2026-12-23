import { useEffect, useState } from 'react';
import { api } from './api';
import { byUrgency, localDay, quickParse } from './dates';
import TaskDialog from './TaskDialog';

const COLUMNS = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']];

export default function Board({ data, user, run, tick }) {
  const [search, setSearch] = useState('');
  const [mine, setMine] = useState(false);
  const [editing, setEditing] = useState(null);
  const [stats, setStats] = useState(null);
  const base = `/boards/${data._id}`;
  const today = localDay();
  const names = Object.fromEntries(data.members.map((m) => [m._id, m.name]));

  useEffect(() => {
    api(`${base}/stats?today=${today}`).then(setStats, () => {});
  }, [base, today, tick]);

  const needle = search.toLowerCase();
  const visible = data.tasks
    .filter((t) => (!mine || t.assignee === user._id)
      && `#${t.number} ${t.title} ${t.tags.join(' ')}`.toLowerCase().includes(needle))
    .sort(byUrgency);

  const move = (task, status) => task.status !== status &&
    run(`${base}/tasks/${task._id}`, { method: 'PATCH', body: { status, version: task.version } });

  async function quickAdd(e) {
    e.preventDefault();
    const form = e.target;
    const task = quickParse(form.text.value);
    if (task.title && await run(`${base}/tasks`, { method: 'POST', body: task })) form.reset();
  }

  async function invite(e) {
    e.preventDefault();
    const form = e.target;
    if (await run(`${base}/members`, { method: 'POST', body: { email: form.email.value } })) form.reset();
  }

  return (
    <>
      {stats && (
        <section className="stats">
          <Stat label="Total" value={stats.total} />
          <Stat label="Overdue" value={stats.overdue} tone={stats.overdue ? 'bad' : ''} />
          <Stat label="Due today" value={stats.dueToday} />
          <div className="panel stat">
            <span className="muted">Completed</span>
            <b>{stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%</b>
            <progress value={stats.done} max={stats.total || 1} />
          </div>
        </section>
      )}

      <form onSubmit={quickAdd} className="row">
        <input name="text" className="grow" required maxLength={200}
          placeholder="Quick add: Fix login tomorrow !high #backend" />
        <button className="primary">Add task</button>
      </form>
      <div className="row">
        <input type="search" placeholder="Search title, tag or number" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="check"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />Assigned to me</label>
      </div>

      <section className="columns">
        {COLUMNS.map(([status, label]) => (
          <div key={status} className="column"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const task = data.tasks.find((t) => t._id === e.dataTransfer.getData('text/plain'));
              if (task) move(task, status);
            }}>
            <h2>{label} <span className="muted">{visible.filter((t) => t.status === status).length}</span></h2>
            {visible.filter((t) => t.status === status).map((t) => {
              const late = t.status !== 'done' && t.dueDate && t.dueDate < today;
              return (
                <article key={t._id} draggable className={`panel card ${late ? 'late' : ''}`}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', t._id)}>
                  <div className="row between">
                    <span className="muted">#{t.number}</span>
                    <span className={`chip ${t.priority}`}>{t.priority}</span>
                  </div>
                  <button className="title" onClick={() => setEditing(t)}>{t.title}</button>
                  <div className="row wrap">
                    {t.dueDate && <span className={late ? 'error' : 'muted'}>{late ? 'Overdue ' : 'Due '}{t.dueDate}</span>}
                    {t.tags.map((tag) => <span key={tag} className="chip">#{tag}</span>)}
                    {names[t.assignee] && <span className="muted">@{names[t.assignee]}</span>}
                  </div>
                  <select aria-label={`Status of task ${t.number}`} value={t.status} onChange={(e) => move(t, e.target.value)}>
                    {COLUMNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </article>
              );
            })}
          </div>
        ))}
      </section>

      <section className="columns two">
        <div className="panel">
          <h2>Members</h2>
          <ul>{data.members.map((m) => <li key={m._id}>{m.name} <span className="muted">{m.email}</span></li>)}</ul>
          {data.owner === user._id && (
            <form onSubmit={invite} className="row">
              <input name="email" type="email" required placeholder="Teammate’s email" className="grow" />
              <button>Add</button>
            </form>
          )}
        </div>
        <div className="panel">
          <h2>Recent activity</h2>
          <ul>{data.activity.map((a) => <li key={a._id}><b>{a.actor?.name}</b> {a.text}</li>)}</ul>
        </div>
      </section>

      {editing && <TaskDialog task={editing} members={data.members} path={`${base}/tasks/${editing._id}`} run={run} onClose={() => setEditing(null)} />}
    </>
  );
}

const Stat = ({ label, value, tone = '' }) => (
  <div className="panel stat"><span className="muted">{label}</span><b className={tone}>{value}</b></div>
);
