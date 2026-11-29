import { expect, test } from 'vitest';
import type { AvailabilityCalendar, CreateBookingData, EventType } from '../frontend/src/api/generated/types.gen';
import { buildApp } from '../server/app.ts';
import { expectOpenApiResponse, validateOpenApiRequest } from './openapi.ts';

const eventTypes: EventType[] = [
  { id: 'introduction', title: 'Знакомство', description: 'Короткий звонок.', durationMinutes: 30 },
  { id: 'consultation', title: 'Консультация', description: 'Разговор о вашей задаче.', durationMinutes: 60 },
];
const bookingsPath = '/api/bookings';
const upcomingPath = '/api/bookings/upcoming';
const slotsPath = '/api/event-types/{id}/slots';
const booking = {
  eventTypeId: 'consultation',
  startAt: '2026-11-27T10:00:00+04:00',
  guestName: '  Анна  ',
} satisfies CreateBookingData['body'];

const buildBookingApp = () => buildApp({ eventTypes, now: () => new Date('2026-11-25T21:00:00Z') });

function submitBooking(address: string, body: unknown) {
  return fetch(new URL(bookingsPath, address), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function listUpcomingBookings(address: string) {
  return expectOpenApiResponse(await fetch(new URL(upcomingPath, address)), upcomingPath, 'get', 200);
}

test('the upcoming bookings list is empty before any booking is confirmed', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    expect(await listUpcomingBookings(address)).toEqual([]);
  } finally {
    await app.close();
  }
});

test('the upcoming list orders all meeting types by start time and drops bookings that have started', async () => {
  let now = new Date('2026-11-25T21:00:00Z');
  const app = buildApp({ eventTypes, now: () => now });
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const later = await expectOpenApiResponse(await submitBooking(address, {
      ...booking,
      eventTypeId: 'introduction',
      startAt: '2026-11-27T07:00:00Z',
      guestName: 'Борис',
    }), bookingsPath, 'post', 201);
    const earlier = await expectOpenApiResponse(await submitBooking(address, booking), bookingsPath, 'post', 201);
    expect(await listUpcomingBookings(address)).toEqual([earlier, later]);

    now = new Date('2026-11-27T06:15:00Z');
    expect(await listUpcomingBookings(address)).toEqual([later]);
  } finally {
    await app.close();
  }
});

test('a confirmed booking excludes overlapping slots across meeting types and permits adjacency', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const confirmed = await expectOpenApiResponse(await submitBooking(address, booking), bookingsPath, 'post', 201);
    expect(confirmed).toEqual({
      id: expect.any(String),
      eventTypeId: 'consultation',
      eventTypeTitle: 'Консультация',
      startAt: '2026-11-27T06:00:00.000Z',
      endAt: '2026-11-27T07:00:00.000Z',
      guestName: 'Анна',
    });

    const overlap = await submitBooking(address, {
      ...booking,
      eventTypeId: 'introduction',
      startAt: '2026-11-27T06:30:00Z',
    });
    expect(await expectOpenApiResponse(overlap, bookingsPath, 'post', 409)).toMatchObject({ code: 'SLOT_TAKEN' });

    const repeated = await submitBooking(address, booking);
    expect(await expectOpenApiResponse(repeated, bookingsPath, 'post', 409)).toMatchObject({ code: 'SLOT_TAKEN' });

    const slotsResponse = await fetch(new URL('/api/event-types/introduction/slots', address));
    const calendar = await expectOpenApiResponse(slotsResponse, slotsPath, 'get', 200) as AvailabilityCalendar;
    expect(calendar.days[0].slots[0]).toEqual({
      startAt: '2026-11-27T07:00:00.000Z',
      endAt: '2026-11-27T07:30:00.000Z',
    });

    const adjacent = await submitBooking(address, {
      ...booking,
      eventTypeId: 'introduction',
      startAt: '2026-11-27T07:00:00.000Z',
    });
    expect(await expectOpenApiResponse(adjacent, bookingsPath, 'post', 201)).toMatchObject({
      startAt: '2026-11-27T07:00:00.000Z',
      endAt: '2026-11-27T07:30:00.000Z',
    });
  } finally {
    await app.close();
  }
});

test('a booking with a topic keeps the trimmed topic in the owner list and omits empty topics', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const withTopic = await expectOpenApiResponse(await submitBooking(address, {
      ...booking,
      topic: '  Обсуждение договора  ',
    }), bookingsPath, 'post', 201);
    expect(withTopic).toMatchObject({ guestName: 'Анна', topic: 'Обсуждение договора' });

    const withoutTopic = await expectOpenApiResponse(await submitBooking(address, {
      ...booking,
      eventTypeId: 'introduction',
      startAt: '2026-11-27T07:00:00Z',
      guestName: 'Борис',
      topic: '   ',
    }), bookingsPath, 'post', 201);
    expect(withoutTopic).not.toHaveProperty('topic');
    expect(await listUpcomingBookings(address)).toEqual([withTopic, withoutTopic]);
  } finally {
    await app.close();
  }
});

test('the request contract and server agree on topic length after trimming', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const topic120 = 'т'.repeat(120);
    const padded120 = ` \t${topic120} `;
    const acceptedRequest = { ...booking, topic: padded120 };
    const acceptedContract = validateOpenApiRequest(bookingsPath, 'post', acceptedRequest);
    expect(acceptedContract.valid, acceptedContract.errors).toBe(true);
    expect(await expectOpenApiResponse(
      await submitBooking(address, acceptedRequest),
      bookingsPath,
      'post',
      201,
    )).toMatchObject({ topic: topic120 });

    const padded121 = `  ${'т'.repeat(121)}  `;
    const rejectedRequest = { ...booking, topic: padded121 };
    const rejectedContract = validateOpenApiRequest(bookingsPath, 'post', rejectedRequest);
    expect(rejectedContract.valid, rejectedContract.errors).toBe(false);
    expect(await expectOpenApiResponse(
      await submitBooking(address, rejectedRequest),
      bookingsPath,
      'post',
      400,
    )).toMatchObject({ code: 'INVALID_INPUT' });

    const emptyContract = validateOpenApiRequest(bookingsPath, 'post', { ...booking, topic: '   ' });
    expect(emptyContract.valid, emptyContract.errors).toBe(true);
    expect(validateOpenApiRequest(bookingsPath, 'post', { ...booking, topic: 'Тема\nзаписи' }).valid).toBe(false);
  } finally {
    await app.close();
  }
});

test('invalid topics and conflicting slots with a topic do not create extra bookings', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    for (const topic of [`  ${'т'.repeat(121)}  `, 'Обсуждение\nдоговора']) {
      const invalid = await expectOpenApiResponse(
        await submitBooking(address, { ...booking, topic }),
        bookingsPath,
        'post',
        400,
      );
      expect(invalid).toMatchObject({ code: 'INVALID_INPUT' });
    }

    const slotsResponse = await fetch(new URL('/api/event-types/consultation/slots', address));
    const calendar = await expectOpenApiResponse(slotsResponse, slotsPath, 'get', 200) as AvailabilityCalendar;
    expect(calendar.days[0].slots[0]).toEqual({
      startAt: '2026-11-27T06:00:00.000Z',
      endAt: '2026-11-27T07:00:00.000Z',
    });

    const confirmed = await expectOpenApiResponse(await submitBooking(address, {
      ...booking,
      topic: 'Обсуждение договора',
    }), bookingsPath, 'post', 201);
    const conflict = await expectOpenApiResponse(await submitBooking(address, {
      ...booking,
      eventTypeId: 'introduction',
      startAt: '2026-11-27T06:30:00Z',
      guestName: 'Борис',
      topic: 'Уточнить график',
    }), bookingsPath, 'post', 409);
    expect(conflict).toMatchObject({ code: 'SLOT_TAKEN' });
    expect(await listUpcomingBookings(address)).toEqual([confirmed]);
  } finally {
    await app.close();
  }
});

test('two concurrent overlapping requests produce one confirmation and one conflict', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const responses = await Promise.all([
      submitBooking(address, booking),
      submitBooking(address, {
        eventTypeId: 'introduction',
        startAt: '2026-11-27T06:30:00Z',
        guestName: 'Борис',
      }),
    ]);
    const [confirmed, conflict] = responses.sort((left, right) => left.status - right.status);

    const winner = await expectOpenApiResponse(confirmed, bookingsPath, 'post', 201);
    expect(await expectOpenApiResponse(conflict, bookingsPath, 'post', 409)).toMatchObject({ code: 'SLOT_TAKEN' });
    expect(await listUpcomingBookings(address)).toEqual([winner]);
  } finally {
    await app.close();
  }
});

test('invalid booking fields and starts fail the contract without reserving the slot', async () => {
  const app = buildBookingApp();
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    const invalidBookings = [
      null,
      [],
      {},
      { ...booking, guestName: 42 },
      { ...booking, guestName: '  \t  ' },
      { ...booking, eventTypeId: '' },
      { ...booking, startAt: '2026-11-27T06:00:00' },
      { ...booking, startAt: '2026-11-27 06:00:00Z' },
      { ...booking, startAt: '2026-11-27T06:00:00.0001Z' },
      { ...booking, startAt: '2026-11-31T06:00:00Z' },
      { ...booking, startAt: '2026-11-26T06:00:00Z' },
      { ...booking, startAt: '2026-12-11T06:00:00Z' },
      { ...booking, startAt: '2026-11-28T06:00:00Z' },
      { ...booking, startAt: '2026-11-27T05:45:00Z' },
      { ...booking, startAt: '2026-11-27T06:01:00Z' },
      { ...booking, startAt: '2026-11-27T06:00:01Z' },
      { ...booking, startAt: '2026-11-27T13:15:00Z' },
    ];
    for (const invalid of invalidBookings) {
      const response = await submitBooking(address, invalid);
      expect(response.status, JSON.stringify(invalid)).toBe(400);
      expect(await expectOpenApiResponse(response, bookingsPath, 'post', 400)).toMatchObject({ code: 'INVALID_INPUT' });
    }

    const malformed = await fetch(new URL(bookingsPath, address), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    });
    expect(await expectOpenApiResponse(malformed, bookingsPath, 'post', 400)).toMatchObject({ code: 'INVALID_INPUT' });

    const unknownType = await submitBooking(address, { ...booking, eventTypeId: 'unknown' });
    expect(await expectOpenApiResponse(unknownType, bookingsPath, 'post', 404)).toMatchObject({
      code: 'EVENT_TYPE_NOT_FOUND',
    });

    await expectOpenApiResponse(await submitBooking(address, booking), bookingsPath, 'post', 201);
  } finally {
    await app.close();
  }
});

test('an exact booking retry still conflicts after the booked day leaves the window', async () => {
  let now = new Date('2026-11-25T21:00:00Z');
  const app = buildApp({ eventTypes, now: () => now });
  try {
    const address = await app.listen({ host: '127.0.0.1', port: 0 });
    await expectOpenApiResponse(await submitBooking(address, booking), bookingsPath, 'post', 201);

    now = new Date('2026-11-26T20:00:00Z');
    const repeated = await submitBooking(address, { ...booking, startAt: '2026-11-27T06:00:00Z' });
    expect(await expectOpenApiResponse(repeated, bookingsPath, 'post', 409)).toMatchObject({ code: 'SLOT_TAKEN' });

    const expired = await submitBooking(address, { ...booking, guestName: 'Борис' });
    expect(await expectOpenApiResponse(expired, bookingsPath, 'post', 400)).toMatchObject({ code: 'INVALID_INPUT' });
    expect(await listUpcomingBookings(address)).toHaveLength(1);
  } finally {
    await app.close();
  }
});
