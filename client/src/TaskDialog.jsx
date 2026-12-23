import { useEffect, useRef } from 'react';

export default function TaskDialog({ task, members, path, run, onClose }) {
  const dialog = useRef(null);
  useEffect(() => { if (!dialog.current.open) dialog.current.showModal(); }, []);

  async function save(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    // task.version is the version from when the dialog opened, so a teammate's newer edit is not overwritten.
    await run(path, { method: 'PATCH', body: {
      ...f,
      dueDate: f.dueDate || null,
      assignee: f.assignee || null,
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
      version: task.version,
    } });
    onClose();
  }

  return (
    <dialog ref={dialog} onClose={onClose}>
      <form onSubmit={save} className="stack">
        <h2>Task #{task.number}</h2>
        <label>Title<input name="title" defaultValue={task.title} required maxLength={200} /></label>
        <label>Description<textarea name="description" defaultValue={task.description} rows={4} maxLength={2000} /></label>
        <label>Priority<select name="priority" defaultValue={task.priority}>
          <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
        </select></label>
        <label>Due date<input type="date" name="dueDate" defaultValue={task.dueDate || ''} /></label>
        <label>Assignee<select name="assignee" defaultValue={task.assignee || ''}>
          <option value="">Nobody</option>
          {members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
        </select></label>
        <label>Tags (comma separated)<input name="tags" defaultValue={task.tags.join(', ')} /></label>
        <div className="row between">
          <button type="button" className="danger" onClick={async () => {
            await run(path, { method: 'DELETE' });
            onClose();
          }}>Delete</button>
          <span className="row">
            <button type="button" onClick={onClose}>Cancel</button>
            <button className="primary">Save</button>
          </span>
        </div>
      </form>
    </dialog>
  );
}
