import { Router } from 'express';
import { isValidObjectId, Types } from 'mongoose';
import { Board, Task, Activity, User } from '../models.js';
import { requireUser } from '../auth.js';
import { HttpError } from '../errors.js';
import * as schemas from '../schemas.js';

const MAX_TASKS = 500;

export default function boardRoutes(io) {
  const router = Router();
  router.use(requireUser);

  const changed = (boardId) => io.to(`board:${boardId}`).emit('board:changed', String(boardId));
  const log = (req, text) => Activity.create({ board: req.board._id, actor: req.user._id, text });

  router.get('/', async (req, res) => {
    res.json(await Board.find({ members: req.user._id }).select('name owner').sort('createdAt').lean());
  });

  router.post('/', async (req, res) => {
    const { name } = schemas.board.parse(req.body);
    const board = await Board.create({ name, owner: req.user._id, members: [req.user._id] });
    res.status(201).json({ _id: board._id, name, owner: board.owner });
  });

  // Every /:boardId route checks membership here. Non-members get 404 so ids cannot be probed.
  router.param('boardId', async (req, res, next, boardId) => {
    req.board = isValidObjectId(boardId) && await Board.findOne({ _id: boardId, members: req.user?._id });
    if (!req.board) throw new HttpError(404, 'Board not found');
    next();
  });

  router.get('/:boardId', async (req, res) => {
    const board = req.board._id;
    const [{ members }, tasks, activity] = await Promise.all([
      req.board.populate('members', 'name email'),
      Task.find({ board }).sort('number').lean(),
      Activity.find({ board }).sort('-createdAt').limit(20).populate('actor', 'name').lean(),
    ]);
    res.json({ _id: board, name: req.board.name, owner: req.board.owner, members, tasks, activity });
  });

  router.post('/:boardId/members', async (req, res) => {
    if (!req.board.owner.equals(req.user._id)) throw new HttpError(403, 'Only the owner can add members');
    const { email } = schemas.member.parse(req.body);
    const user = await User.findOne({ email });
    if (!user) throw new HttpError(404, 'No account with that email');
    await Board.updateOne({ _id: req.board._id }, { $addToSet: { members: user._id } });
    await log(req, `added ${user.name} to the board`);
    changed(req.board._id);
    res.status(204).end();
  });

  const checkAssignee = (req, assignee) => {
    if (assignee && !req.board.members.some((m) => m.equals(assignee))) {
      throw new HttpError(400, 'Assignee must be a board member');
    }
  };

  router.post('/:boardId/tasks', async (req, res) => {
    const data = schemas.newTask.parse(req.body);
    checkAssignee(req, data.assignee);
    if (await Task.countDocuments({ board: req.board._id }) >= MAX_TASKS) {
      throw new HttpError(409, `A board holds at most ${MAX_TASKS} tasks`);
    }
    const { taskSeq } = await Board.findByIdAndUpdate(
      req.board._id, { $inc: { taskSeq: 1 } }, { returnDocument: 'after' });
    const task = await Task.create({
      ...data,
      board: req.board._id,
      number: taskSeq,
      completedAt: data.status === 'done' ? new Date() : null,
    });
    await log(req, `created #${taskSeq} ${task.title}`);
    changed(req.board._id);
    res.status(201).json(task);
  });

  router.patch('/:boardId/tasks/:taskId', async (req, res) => {
    const { version, ...changes } = schemas.taskPatch.parse(req.body);
    checkAssignee(req, changes.assignee);
    const filter = { _id: req.params.taskId, board: req.board._id };
    const current = isValidObjectId(filter._id) && await Task.findOne(filter);
    if (!current) throw new HttpError(404, 'Task not found');

    if (changes.status && changes.status !== current.status) {
      changes.completedAt = changes.status === 'done' ? new Date() : null;
    }
    // Optimistic locking: the write only succeeds if nobody changed the task since it was read.
    const task = await Task.findOneAndUpdate(
      { ...filter, version },
      { $set: changes, $inc: { version: 1 } },
      { returnDocument: 'after', runValidators: true },
    );
    if (!task) throw new HttpError(409, 'Someone else changed this task. Reopen it and try again.');
    await log(req, changes.status && changes.status !== current.status
      ? `moved #${task.number} to ${task.status}`
      : `edited #${task.number} ${task.title}`);
    changed(req.board._id);
    res.json(task);
  });

  router.delete('/:boardId/tasks/:taskId', async (req, res) => {
    const task = isValidObjectId(req.params.taskId)
      && await Task.findOneAndDelete({ _id: req.params.taskId, board: req.board._id });
    if (!task) throw new HttpError(404, 'Task not found');
    await log(req, `deleted #${task.number} ${task.title}`);
    changed(req.board._id);
    res.status(204).end();
  });

  // Counted inside MongoDB. "today" comes from the client because "overdue" depends on its time zone.
  router.get('/:boardId/stats', async (req, res) => {
    const today = schemas.today.parse(req.query.today);
    const count = (cond) => ({ $sum: { $cond: [cond, 1, 0] } });
    const open = { $ne: ['$status', 'done'] };
    const [stats] = await Task.aggregate([
      { $match: { board: new Types.ObjectId(req.board._id) } },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        done: count({ $eq: ['$status', 'done'] }),
        overdue: count({ $and: [open, { $eq: [{ $type: '$dueDate' }, 'string'] }, { $lt: ['$dueDate', today] }] }),
        dueToday: count({ $and: [open, { $eq: ['$dueDate', today] }] }),
      } },
      { $project: { _id: 0 } },
    ]);
    res.json(stats || { total: 0, done: 0, overdue: 0, dueToday: 0 });
  });

  return router;
}
