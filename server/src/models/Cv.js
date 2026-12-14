import mongoose from 'mongoose';

const cvSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ['draft', 'published', 'archived'], required: true },
    sha256: { type: String, required: true, match: /^[0-9a-f]{64}$/ },
    size: { type: Number, required: true },
    bytes: { type: Buffer, required: true, select: false }, // never loaded by list/meta queries
    uploadedAt: { type: Date, required: true },
    publishedAt: { type: Date, default: null },
  },
  { strict: true },
);
// At most one published version, enforced by the database.
cvSchema.index({ status: 1 }, { unique: true, partialFilterExpression: { status: 'published' } });

export const Cv = mongoose.models.Cv || mongoose.model('Cv', cvSchema);
