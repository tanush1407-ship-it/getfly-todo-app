import mongoose from 'mongoose'

const taskSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  dueAt: { type: Date, default: null },
  completedAt: { type: Date, default: null }
}, { timestamps: true })

taskSchema.index({ userId: 1, completedAt: 1, dueAt: 1 })
taskSchema.index({ title: 'text', description: 'text' })
export default mongoose.model('Task', taskSchema)
