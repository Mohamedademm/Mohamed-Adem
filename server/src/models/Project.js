import mongoose from 'mongoose';

const bi = { fr: { type: String, required: true }, en: { type: String, required: true } };

const projectSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, match: /^[a-z0-9-]+$/ },
    title: bi,
    summary: bi,
    problem: bi,
    solution: bi,
    result: bi,
    stack: [String],
    role: { type: String, required: true },
    repos: [String],
    demo: { type: { type: String, enum: ['live', 'video', 'none'], default: 'none' }, url: String },
    media: [{ url: String, alt: bi }],
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0, index: true },
    toConfirm: { type: Boolean, default: false },
  },
  { timestamps: true, strict: true },
);

export const Project = mongoose.models.Project || mongoose.model('Project', projectSchema);
