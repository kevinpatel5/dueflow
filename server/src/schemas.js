import { z } from 'zod';
import { STATUSES, PRIORITIES } from './models.js';

const email = z.string().trim().toLowerCase().pipe(z.email());
const id = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const register = z.strictObject({
  name: z.string().trim().min(1).max(60),
  email,
  password: z.string().min(8).max(72), // bcrypt ignores bytes past 72
});
export const login = z.strictObject({ email, password: z.string().min(1).max(72) });
export const board = z.strictObject({ name: z.string().trim().min(1).max(60) });
export const member = z.strictObject({ email });

// strictObject rejects unknown keys, so clients cannot set board, number or completedAt.
const taskFields = {
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000),
  status: z.enum(STATUSES),
  priority: z.enum(PRIORITIES),
  dueDate: z.iso.date().nullable(),
  tags: z.array(z.string().trim().toLowerCase().min(1).max(24)).max(8),
  assignee: id.nullable(),
};
const optional = Object.fromEntries(Object.entries(taskFields).map(([k, v]) => [k, v.optional()]));

export const newTask = z.strictObject({ ...optional, title: taskFields.title });
export const taskPatch = z.strictObject({ ...optional, version: z.int().min(0) });
export const today = z.iso.date();
