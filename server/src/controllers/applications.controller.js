import mongoose from 'mongoose';
import { Application, STATUSES } from '../models/Application.js';
import { ApiError } from '../utils/ApiError.js';

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Loads an application owned by the current user, or throws 404. */
async function findOwned(req) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    throw ApiError.notFound('Application not found');
  }
  const application = await Application.findOne({ _id: id, user: req.user._id });
  if (!application) throw ApiError.notFound('Application not found');
  return application;
}

export async function listApplications(req, res) {
  const { status, search, sort, page, limit } = req.validatedQuery;

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: pattern }, { position: pattern }, { location: pattern }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
}

export async function getStats(req, res) {
  const [result] = await Application.aggregate([
    { $match: { user: req.user._id } },
    {
      $facet: {
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        // An application counts as "progressed" if it ever reached interview or offer,
        // even if it was rejected afterwards.
        progressed: [
          { $match: { 'statusHistory.status': { $in: ['interview', 'offer'] } } },
          { $count: 'count' },
        ],
      },
    },
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of result.byStatus) byStatus[row._id] = row.count;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);

  const submitted = total - byStatus.wishlist;
  const progressed = result.progressed[0]?.count ?? 0;
  const responseRate = submitted ? Math.round((progressed / submitted) * 100) : 0;

  res.json({ total, byStatus, responseRate });
}

export async function getApplication(req, res) {
  res.json(await findOwned(req));
}

export async function createApplication(req, res) {
  const application = await Application.create({ ...req.body, user: req.user._id });
  res.status(201).json(application);
}

export async function updateApplication(req, res) {
  const application = await findOwned(req);
  application.set(req.body);
  await application.save();
  res.json(application);
}

export async function deleteApplication(req, res) {
  const application = await findOwned(req);
  await application.deleteOne();
  res.status(204).end();
}
