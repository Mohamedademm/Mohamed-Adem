import mongoose from 'mongoose';

const { Mixed } = mongoose.Schema.Types;

// Singleton document. Content is validated by zod (schemas/site.js) before any write;
// sections are stored as Mixed so the zod schema stays the single source of truth.
const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'main' },
    profile: Mixed,
    home: Mixed,
    about: Mixed,
    skills: Mixed,
    education: Mixed,
    experience: Mixed,
    languages: Mixed,
    social: Mixed,
    contact: Mixed,
    footer: Mixed,
    toConfirm: [String],
    meta: { updatedAt: Date, version: { type: Number, required: true, default: 1 } },
  },
  { strict: true, minimize: false },
);

export const SiteContent = mongoose.models.SiteContent || mongoose.model('SiteContent', siteContentSchema);
