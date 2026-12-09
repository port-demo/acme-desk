'use server';
import { revalidatePath } from 'next/cache';
import { findTicket } from '../../../lib/tickets.mjs';
import { sendQuickReply } from '../../../lib/quick-reply.mjs';

export async function quickReplyAction(formData) {
  const ticket = findTicket(String(formData.get('ticketId')));
  if (!ticket) return;
  const loadedAt = Number(formData.get('loadedAt'));
  sendQuickReply({
    ticket,
    replyId: String(formData.get('replyId')),
    agentId: String(formData.get('agentId')),
    msSincePageLoad: loadedAt ? Date.now() - loadedAt : null,
  });
  revalidatePath(`/tickets/${ticket.id}`);
}
