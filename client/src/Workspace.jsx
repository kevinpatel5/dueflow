import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api';
import Board from './Board';

export default function Workspace({ user, onSignOut }) {
  const [boards, setBoards] = useState(null);
  const [boardId, setBoardId] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [socket, setSocket] = useState(null);
  const [tick, setTick] = useState(0); // bumped whenever the board should be re-read

  const refresh = useCallback(() => setTick((t) => t + 1), []);
  // Runs a change, shows its error if it fails, and re-reads the board either way.
  const run = useCallback(async (path, options) => {
    setError('');
    try {
      return (await api(path, options)) ?? true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      refresh();
    }
  }, [refresh]);

  useEffect(() => {
    const s = io({ transports: ['websocket'] });
    setSocket(s);
    return () => s.disconnect();
  }, []);

  useEffect(() => {
    api('/boards').then((list) => {
      setBoards(list);
      setBoardId((id) => id || list[0]?._id || null);
    }, (e) => setError(e.message));
  }, [tick]);

  useEffect(() => {
    if (!socket || !boardId) return;
    const join = () => { socket.emit('board:join', boardId); refresh(); }; // also catches up after a reconnect
    socket.on('connect', join).on('board:changed', refresh);
    if (socket.connected) join();
    return () => { socket.off('connect', join).off('board:changed', refresh); };
  }, [socket, boardId, refresh]);

  useEffect(() => {
    if (!boardId) return;
    let stale = false; // ignore a slow response for a board we already left
    api(`/boards/${boardId}`).then((d) => !stale && setData(d), (e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [boardId, tick]);

  async function createBoard(e) {
    e.preventDefault();
    const form = e.target;
    const board = await run('/boards', { method: 'POST', body: Object.fromEntries(new FormData(form)) });
    if (board) { setBoardId(board._id); form.reset(); }
  }

  return (
    <div className="shell">
      <header>
        <strong>DueFlow</strong>
        {boards?.length > 0 && (
          <select aria-label="Board" value={boardId || ''} onChange={(e) => setBoardId(e.target.value)}>
            {boards.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        )}
        <form onSubmit={createBoard} className="row">
          <input name="name" placeholder="New board name" required maxLength={60} />
          <button>Create</button>
        </form>
        <span className="spacer" />
        <span className="muted">{user.name}</span>
        <button onClick={onSignOut}>Sign out</button>
      </header>
      {error && <p role="alert" className="error banner">{error}</p>}
      {boards?.length === 0 && <p className="center">Create your first board to get started.</p>}
      {data && data._id === boardId && <Board key={data._id} data={data} user={user} run={run} tick={tick} />}
    </div>
  );
}
