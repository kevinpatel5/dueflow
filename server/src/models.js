import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

export const User = model('User', new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true }));

export const Board = model('Board', new Schema({
  name: { type: String, required: true },
  owner: ref('User'),
  members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  taskSeq: { type: Number, default: 0 }, // per-board task numbers, incremented atomically
}, { timestamps: true }).index({ members: 1 }));

export const STATUSES = ['todo', 'doing', 'done'];
export const PRIORITIES = ['low', 'medium', 'high'];

export const Task = model('Task', new Schema({
  board: ref('Board'),
  number: { type: Number, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  status: { type: String, enum: STATUSES, default: 'todo' },
  priority: { type: String, enum: PRIORITIES, default: 'medium' },
  // A calendar day ("2026-12-31"), not a timestamp, so time zones cannot shift it.
  dueDate: { type: String, default: null },
  tags: [String],
  assignee: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  completedAt: { type: Date, default: null },
  version: { type: Number, default: 0 },
}, { timestamps: true }).index({ board: 1, number: 1 }, { unique: true }));

export const Activity = model('Activity', new Schema({
  board: ref('Board'),
  actor: ref('User'),
  text: String,
}, { timestamps: true }).index({ board: 1, createdAt: -1 }));
