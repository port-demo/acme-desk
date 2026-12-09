import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessage, escapeMrkdwn, ticketUrl, truncate } from '../src/integrations/slack/message.mjs';

const BASE = 'https://desk.example.com';
const n = (over = {}) => ({ kind: 'created', key: 'created:T-1', ticketId: 'T-1', title: 'Server down', customer: 'Globex', assignee: null, ...over });

test('created message has subject, customer and a link', () => {
  const m = buildMessage(n(), { baseUrl: BASE });
  assert.match(m.text, /:rotating_light: Urgent ticket: Server down/);
  assert.match(m.text, /Customer: Globex/);
  assert.match(m.text, /https:\/\/desk\.example\.com\/tickets\/T-1/);
  assert.match(m.blocks[0].text.text, /\*Urgent ticket:\* Server down\n\*Customer:\* Globex/);
  assert.equal(m.blocks[1].elements[0].url, 'https://desk.example.com/tickets/T-1');
  assert.equal(m.blocks[1].elements[0].text.text, 'Open ticket');
  assert.equal(m.unfurl_links, false);
  assert.equal(m.unfurl_media, false);
  assert.equal('link_names' in m, false);
});

test('reassigned variant names the new assignee', () => {
  const m = buildMessage(n({ kind: 'reassigned', assignee: 'Dana' }), { baseUrl: BASE });
  assert.match(m.text, /:repeat: Urgent ticket reassigned to Dana: Server down/);
  assert.match(m.blocks[0].text.text, /\*Urgent ticket reassigned to Dana:\* Server down/);
});

test('Slack markup in subject, customer and assignee is neutralised', () => {
  const evil = '<!channel> <!here> <@U123> <https://evil.example|click> & done';
  const m = buildMessage(n({ kind: 'reassigned', title: evil, customer: evil, assignee: evil }), { baseUrl: BASE });
  const texts = [m.text, m.blocks[0].text.text];
  for (const t of texts) {
    assert.equal(t.includes('<'), false, t);
    assert.equal(t.includes('>'), false, t);
    assert.match(t, /&lt;!channel&gt;/);
    assert.match(t, /&lt;@U123&gt;/);
    assert.match(t, /&amp; done/);
  }
  // The only angle-free link is the button URL, which is built from the id, not from user text.
  assert.equal(m.blocks[1].elements[0].url, 'https://desk.example.com/tickets/T-1');
});

test('newlines and control characters are collapsed or removed', () => {
  const m = buildMessage(n({ title: 'a\nb\r\nc\u0000d\u0007e' }), { baseUrl: BASE });
  const subjectLine = m.blocks[0].text.text.split('\n')[0];
  assert.match(subjectLine, /Urgent ticket:\* a b cde$/);
  assert.equal(m.text.includes('\n'), false);
  assert.equal(/[\u0000-\u001f]/.test(subjectLine), false);
  assert.equal(escapeMrkdwn('x\u0000y'), 'xy');
});

test('long subject and customer are truncated; entities are not cut in half', () => {
  const m = buildMessage(n({ title: 'x'.repeat(400), customer: '&'.repeat(300) }), { baseUrl: BASE });
  const subject = m.blocks[0].text.text.split('\n')[0];
  assert.ok(subject.endsWith('…'));
  assert.ok(subject.length < 200);
  const customerLine = m.blocks[0].text.text.split('\n')[1];
  assert.match(customerLine, /^\*Customer:\* (&amp;)+…$/);
  assert.equal(truncate('abc', 3), 'abc');
  assert.equal(truncate('abcd', 3), 'ab…');
});

test('ticket id with special characters is URL-encoded', () => {
  assert.equal(ticketUrl(BASE, 'T 1/../x?y'), 'https://desk.example.com/tickets/T%201%2F..%2Fx%3Fy');
  assert.equal(ticketUrl('https://desk.example.com/', 'T-1'), 'https://desk.example.com/tickets/T-1');
});

test('missing or invalid base URL omits the button but the message is still valid', () => {
  for (const baseUrl of [undefined, '', 'not a url', 'javascript:alert(1)']) {
    const m = buildMessage(n(), { baseUrl });
    assert.equal(m.blocks.length, 1);
    assert.match(m.text, /Urgent ticket: Server down \| Customer: Globex$/);
  }
});
