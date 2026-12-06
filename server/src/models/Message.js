import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 200 },
    subject: { type: String, required: true, maxlength: 150 },
    body: { type: String, required: true, maxlength: 5000 },
    ipHash: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: true },
);

export const Message = mongoose.models.Message || mongoose.model('Message', messageSchema);
