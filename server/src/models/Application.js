import mongoose from 'mongoose';

export const STATUSES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'];

const statusChangeSchema = new mongoose.Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    position: { type: String, required: true, trim: true, maxlength: 120 },
    status: { type: String, enum: STATUSES, default: 'wishlist' },
    location: { type: String, trim: true, maxlength: 120 },
    jobUrl: { type: String, trim: true },
    salary: { type: Number, min: 0 },
    appliedAt: { type: Date },
    notes: { type: String, maxlength: 2000 },
    statusHistory: { type: [statusChangeSchema], default: [] },
  },
  { timestamps: true },
);

// Most list queries filter by owner and status and sort by recency.
applicationSchema.index({ user: 1, status: 1, updatedAt: -1 });

// Record every status change (including the initial one) in the history.
applicationSchema.pre('save', function trackStatus() {
  if (this.isNew || this.isModified('status')) {
    this.statusHistory.push({ status: this.status, changedAt: new Date() });
    if (this.status === 'applied' && !this.appliedAt) {
      this.appliedAt = new Date();
    }
  }
});

applicationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const Application = mongoose.model('Application', applicationSchema);
