import mongoose from 'mongoose';

const FeedbackSchema = new mongoose.Schema({
  kind: { type: String, enum: ['feedback', 'bug', 'urgent', 'idea'], default: 'feedback', index: true },
  subject: { type: String, maxlength: 200, default: '' },
  message: { type: String, required: true, maxlength: 5000 },
  name: { type: String, maxlength: 120, default: '' },
  email: { type: String, maxlength: 254, default: '' },
  page: { type: String, maxlength: 300, default: '' },
  ua: { type: String, maxlength: 300, default: '' },
  status: { type: String, enum: ['new', 'seen', 'resolved'], default: 'new', index: true },
  mailed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now, index: true },
});

export default mongoose.models.Feedback || mongoose.model('Feedback', FeedbackSchema);
