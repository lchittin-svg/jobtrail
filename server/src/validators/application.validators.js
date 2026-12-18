import { z } from 'zod';
import { STATUSES } from '../models/Application.js';

// Empty strings from HTML forms mean "not set".
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v === '' ? undefined : v));

const blankToUndefined = (v) => (v === '' || v === null ? undefined : v);

const baseFields = {
  company: z.string('Company is required').trim().min(1, 'Company is required').max(120),
  position: z.string('Position is required').trim().min(1, 'Position is required').max(120),
  status: z.enum(STATUSES, `Status must be one of: ${STATUSES.join(', ')}`).optional(),
  location: optionalText(120),
  jobUrl: z
    .union([z.literal(''), z.url('Job URL must be a valid URL')])
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  salary: z.preprocess(
    blankToUndefined,
    z.coerce.number('Salary must be a number').min(0, 'Salary cannot be negative').optional(),
  ),
  appliedAt: z.preprocess(
    blankToUndefined,
    z.coerce.date('Applied date must be a valid date').optional(),
  ),
  notes: optionalText(2000),
};

export const createApplicationSchema = z.object(baseFields).strict();

export const updateApplicationSchema = z
  .object(baseFields)
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const SORT_FIELDS = ['updatedAt', 'createdAt', 'company', 'appliedAt'];

export const listQuerySchema = z.object({
  status: z.enum(STATUSES, `Status must be one of: ${STATUSES.join(', ')}`).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(SORT_FIELDS.flatMap((f) => [f, `-${f}`])).default('-updatedAt'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
