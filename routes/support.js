const express = require('express');
const { body, validationResult } = require('express-validator');
const { Customer, SupportTicket, TicketMessage } = require('../models');
const { serializeDoc } = require('../lib/serializers');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// POST /api/support/tickets
router.post('/tickets', verifyToken('customer'),
  body('subject').notEmpty().isLength({ max: 200 }),
  body('category').isIn(['delivery_issue', 'meal_quality', 'payment', 'subscription', 'other']),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: 'VALIDATION_ERROR' });

    const { subject, category, description, orderId } = req.body;
    const ticket = await SupportTicket.create({
      customer_id: req.user.id,
      order_id: orderId || null,
      category,
      subject,
      description: description || '',
    });

    await TicketMessage.create({
      ticket_id: ticket._id,
      sender_type: 'customer',
      sender_name: req.user.name || 'Customer',
      content: description || subject,
    });

    res.json({ success: true, ticket: serializeDoc(ticket.toObject()) });
  }
);

// GET /api/support/tickets (customer's own)
router.get('/tickets', verifyToken('customer'), async (req, res) => {
  const tickets = await SupportTicket.find({ customer_id: req.user.id }).sort({ created_at: -1 }).lean();
  res.json({ tickets: serializeDoc(tickets) });
});

// GET /api/support/tickets/:id
router.get('/tickets/:id', verifyToken('customer'), async (req, res) => {
  const ticket = await SupportTicket.findOne({ _id: req.params.id, customer_id: req.user.id }).lean();
  if (!ticket) return res.status(404).json({ error: 'NOT_FOUND' });
  const messages = await TicketMessage.find({ ticket_id: req.params.id, is_internal: false }).sort({ created_at: 1 }).lean();
  res.json({ ticket: serializeDoc(ticket), messages: serializeDoc(messages) });
});

// POST /api/support/tickets/:id/messages
router.post('/tickets/:id/messages', verifyToken('customer'),
  body('content').notEmpty(),
  async (req, res) => {
    const ticket = await SupportTicket.findOne({ _id: req.params.id, customer_id: req.user.id }).lean();
    if (!ticket) return res.status(404).json({ error: 'NOT_FOUND' });

    await TicketMessage.create({
      ticket_id: req.params.id,
      sender_type: 'customer',
      sender_name: req.user.name || 'Customer',
      content: req.body.content,
    });

    await SupportTicket.updateOne({ _id: req.params.id }, { $set: { updated_at: new Date() } });
    res.json({ success: true });
  }
);

// Admin: GET all tickets
router.get('/admin/tickets', verifyToken('admin'), async (req, res) => {
  const { status, priority, page = 1, limit = 50 } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  const [tickets, total] = await Promise.all([
    SupportTicket.find(filter)
      .populate('customer_id', 'name phone')
      .sort({ priority: -1, created_at: -1 })
      .limit(Number(limit))
      .skip((Number(page) - 1) * Number(limit))
      .lean(),
    SupportTicket.countDocuments(filter),
  ]);
  res.json({
    tickets: tickets.map((ticket) => serializeDoc({
      ...ticket,
      customer_name: ticket.customer_id?.name || null,
      phone: ticket.customer_id?.phone || null,
    })),
    total,
  });
});

// Admin: GET ticket detail
router.get('/admin/tickets/:id', verifyToken('admin'), async (req, res) => {
  const ticket = await SupportTicket.findById(req.params.id).populate('customer_id', 'name phone').lean();
  if (!ticket) return res.status(404).json({ error: 'NOT_FOUND' });
  const messages = await TicketMessage.find({ ticket_id: req.params.id }).sort({ created_at: 1 }).lean();
  res.json({
    ticket: serializeDoc({
      ...ticket,
      customer_name: ticket.customer_id?.name || null,
      phone: ticket.customer_id?.phone || null,
    }),
    messages: serializeDoc(messages),
  });
});

// Admin: PUT ticket status
router.put('/admin/tickets/:id/status', verifyToken('admin'), async (req, res) => {
  const { status } = req.body;
  await SupportTicket.updateOne({ _id: req.params.id }, { $set: { status, updated_at: new Date() } });
  res.json({ success: true });
});

// Admin: POST reply to ticket
router.post('/admin/tickets/:id/reply', verifyToken('admin'), async (req, res) => {
  const { content, isInternal } = req.body;
  await TicketMessage.create({
    ticket_id: req.params.id,
    sender_type: 'agent',
    sender_name: req.user.name || 'Admin',
    content,
    is_internal: !!isInternal,
  });
  await SupportTicket.updateOne({ _id: req.params.id }, { $set: { updated_at: new Date() } });
  res.json({ success: true });
});

module.exports = router;
