// Pure formatting and escaping of the Slack message.

const SUBJECT_MAX = 150;
const NAME_MAX = 100;

// Slack only requires & < > to be escaped. Escaping them neutralises <!channel>, <!here>, <@U123> and <url|label>.
export const escapeMrkdwn = (s) =>
  String(s ?? '')
    .replace(/[\r\n\u2028\u2029]+/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export const truncate = (s, n) => {
  const str = String(s ?? '');
  return str.length > n ? str.slice(0, n - 1) + '…' : str;
};

export const ticketUrl = (baseUrl, id) => {
  if (!baseUrl) return null;
  try {
    const u = new URL(baseUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  } catch {
    return null;
  }
  return `${String(baseUrl).replace(/\/+$/, '')}/tickets/${encodeURIComponent(id)}`;
};

// Truncate the raw text first, then escape, so an entity such as &amp; is never cut in half.
const clean = (s, max) => escapeMrkdwn(truncate(String(s ?? '').replace(/[\r\n\u2028\u2029]+/g, ' '), max));

export const buildMessage = (notification, { baseUrl } = {}) => {
  const title = clean(notification.title, SUBJECT_MAX);
  const customer = clean(notification.customer, NAME_MAX);
  const url = ticketUrl(baseUrl, notification.ticketId);
  const reassigned = notification.kind === 'reassigned';
  const assignee = reassigned ? clean(notification.assignee, NAME_MAX) : null;

  const headline = reassigned ? `:repeat: Urgent ticket reassigned to ${assignee}:` : ':rotating_light: Urgent ticket:';
  const text = [`${headline} ${title}`, `Customer: ${customer}`, ...(url ? [url] : [])].join(' | ');
  const boldHeadline = reassigned ? `:repeat: *Urgent ticket reassigned to ${assignee}:*` : ':rotating_light: *Urgent ticket:*';

  const blocks = [
    { type: 'section', text: { type: 'mrkdwn', text: `${boldHeadline} ${title}\n*Customer:* ${customer}` } },
  ];
  if (url) {
    blocks.push({
      type: 'actions',
      elements: [{ type: 'button', text: { type: 'plain_text', text: 'Open ticket' }, url }],
    });
  }
  return { text, blocks, unfurl_links: false, unfurl_media: false };
};
