import mongoose from 'mongoose';
import {
  PRIORITY_RANK,
  TICKET_CATEGORY,
  TICKET_PRIORITY,
  TICKET_STATUS,
} from '../config/constants.js';
import { Counter } from './Counter.js';

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, unique: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 150 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 5000 },
    category: {
      type: String,
      enum: Object.values(TICKET_CATEGORY),
      default: TICKET_CATEGORY.GENERAL,
    },
    priority: {
      type: String,
      enum: Object.values(TICKET_PRIORITY),
      default: TICKET_PRIORITY.MEDIUM,
    },
    // Numeric mirror of priority so sorting by priority is by severity, not alphabetically.
    priorityRank: { type: Number, default: PRIORITY_RANK.medium },
    status: { type: String, enum: Object.values(TICKET_STATUS), default: TICKET_STATUS.OPEN },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    commentCount: { type: Number, default: 0 },
    resolvedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        delete ret.priorityRank;
        return ret;
      },
    },
  },
);

ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priorityRank: -1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1 });
ticketSchema.index({ createdAt: -1 });

ticketSchema.pre('validate', async function assignTicketNumber() {
  if (this.isNew && !this.ticketNumber) {
    const seq = await Counter.next('ticket');
    this.ticketNumber = `TCK-${1000 + seq}`;
  }
});

ticketSchema.pre('save', function syncDerivedFields() {
  if (this.isNew || this.isModified('priority')) {
    this.priorityRank = PRIORITY_RANK[this.priority];
  }
  if (!this.isNew && this.isModified('status')) {
    if (this.status === TICKET_STATUS.RESOLVED) this.resolvedAt = new Date();
    if (this.status === TICKET_STATUS.CLOSED) {
      this.closedAt = new Date();
      if (!this.resolvedAt) this.resolvedAt = this.closedAt;
    }
    if (this.status === TICKET_STATUS.OPEN || this.status === TICKET_STATUS.IN_PROGRESS) {
      this.resolvedAt = null;
      this.closedAt = null;
    }
  }
});

export const Ticket = mongoose.model('Ticket', ticketSchema);
